// The memory test's made-up campaign, its two record layouts and its quiz (brief project-files/briefs/campaign-memory.md,
// Build 1): the same seed gives the same records, every hand-written fact stands where its homes say, nothing made up
// by template touches a fact, and the count of the reading is the same size at session 5 and at session 100.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { campaign, SPINE, SPINE_WORDS } from "../../dm-kit/build-test/memory-test/story.mjs";
import { files, foundryData, homesOf, save } from "../../dm-kit/build-test/memory-test/write.mjs";
import { QUIZ, quiz, score, verdict } from "../../dm-kit/build-test/memory-test/quiz.mjs";

const C = campaign();
const flat = (t) => String(t ?? "").replace(/\s+/g, " ");
const LAYOUTS = [[5, "today"], [5, "kept"], [100, "today"], [100, "kept"]];
const lostAt = (at, layout) => C.facts.filter((f) => { const h = homesOf(C, f, { at, layout }); return h.length && h.every((x) => !x.file); }).map((f) => f.id);

test("the same seed gives the same campaign, byte for byte", () => {
  const again = campaign();
  for (const [at, layout] of LAYOUTS) {
    const a = files(C, { at, layout }), b = files(again, { at, layout });
    assert.deepEqual([...a.keys()], [...b.keys()]);
    for (const [k, v] of a) assert.equal(b.get(k), v, k);
  }
  assert.deepEqual(foundryData(C), foundryData(again));
  assert.notEqual(files(campaign({ seed: 18 })).get("sandbox-log.md"), files(C).get("sandbox-log.md"));
});

test("it is the size the growth research estimated", () => {
  const f = files(C, { at: 100, layout: "kept" }), n = (re) => [...f.keys()].filter((k) => re.test(k)).length;
  assert.equal(C.sessions.length, 100);
  assert.ok(n(/^npcs\//) >= 300, `NPC cards: ${n(/^npcs\//)}`);
  assert.ok(n(/^world\//) >= 100, `world cards: ${n(/^world\//)}`);
  assert.equal(n(/^scenes\//), 100);
  assert.equal(n(/^handouts\/recap-/), 100);
  assert.equal(n(/^sessions\//), 97);
  assert.equal(n(/^arc\//), 6);
  const fd = foundryData(C);
  assert.ok(fd.accounts.length >= 400, `accounts: ${fd.accounts.length}`);
  const open = fd.accounts.filter((a) => a.state === "open").length;
  assert.ok(open >= 35 && open <= 80, `open accounts: ${open}`);
  assert.ok(fd.clocks.length >= 33 && fd.clocks.length <= 36, `clocks: ${fd.clocks.length}`);
});

test("every spine fact is in sessions 1 to 30 and stands, word for word, in each file its homes name", () => {
  assert.ok(SPINE.length >= 55, `facts: ${SPINE.length}`);
  assert.equal(new Set(SPINE.map((f) => f.id)).size, SPINE.length);
  for (const f of C.facts) assert.ok(f.s >= 1 && f.s <= 30, f.id);
  for (const [at, layout] of LAYOUTS) {
    const got = files(C, { at, layout }), fd = JSON.stringify(foundryData(C, { at }));
    for (const f of C.facts) for (const h of homesOf(C, f, { at, layout })) {
      if (!h.file) continue;
      const text = h.file === "foundry.json" ? fd : got.get(h.file);
      assert.ok(text !== undefined, `${f.id}: ${h.file} is not written (${layout} at ${at})`);
      const key = h.file === "foundry.json" ? JSON.stringify(f.account?.text ?? f.clock?.name).slice(1, -1) : f.key;
      assert.ok(flat(text).includes(flat(key)) || text.includes(JSON.stringify(f.key).slice(1, -1)), `${f.id}: "${key}" is not in ${h.file} (${layout} at ${at})`);
    }
  }
});

test("kept as the brief says, nothing is lost; kept as today, the facts with no home but an old session or plan are", () => {
  assert.deepEqual(lostAt(5, "kept"), []);
  assert.deepEqual(lostAt(100, "kept"), []);
  assert.deepEqual(lostAt(5, "today"), []);
  assert.deepEqual(lostAt(100, "today"), ["xp-5", "wish-5", "plan-brask", "xp-7", "clipped-pay", "wish-11", "xp-13", "plan-dice", "bramble", "xp-20", "wish-21", "soot", "xp-29"]);
  // and a lost fact's words are in no file at all, so "not in my notes" is the true answer today
  const today = [...files(C, { at: 100, layout: "today" }).values()].map(flat).join("\n") + JSON.stringify(foundryData(C));
  for (const id of lostAt(100, "today")) assert.ok(!today.includes(flat(C.facts.find((f) => f.id === id).key)), id);
});

test("a fact not yet played is nowhere in the record at session 5", () => {
  const five = [...files(C, { at: 5, layout: "kept" }).values()].map(flat).join("\n") + JSON.stringify(foundryData(C, { at: 5 }));
  // (a chapter's plan is written ahead, so a fact the plan holds is there from the chapter's start)
  for (const f of C.facts.filter((x) => x.s > 5 && !x.homes.includes("P"))) assert.ok(!five.includes(flat(f.key)), f.id);
  assert.ok(!/Session (?:[6-9]|\d\d)\b/.test(five));
});

test("no made-up line uses a word a spine fact turns on", () => {
  const spine = new Set(C.facts.map((f) => f.line));
  const check = (what, text) => assert.ok(!SPINE_WORDS.test(text), `${what}: ${text}`);
  for (const k of C.npcs.values()) if (k.filler) { check(k.slug, k.name + k.role); for (const l of Object.values(k.sections).flat()) check(k.slug, l.text); }
  for (const k of C.world.values()) if (k.filler) { check(k.slug, k.name + k.about); for (const l of Object.values(k.sections).flat()) check(k.slug, l.text); }
  for (const a of C.accounts) if (!a.fact) check("account", a.text + (a.outcome ?? ""));
  for (const k of C.clocks) if (!k.fact) check("clock", k.name + k.goal + k.steps.map((s) => s.text + s.trace).join(" "));
  for (const s of C.sessions) {
    for (const l of [...s.sentences, ...s.recap.sentences, ...s.recap.loose, ...s.stars, ...s.xp, ...s.scenes.flatMap((x) => x.lines)])
      if (!spine.has(l) && !spine.has(l.replace(/^\(GM\) /, ""))) check(`session ${s.n}`, l);
  }
});

test("the made-up names are not the sandbox's or the campaign's own people", () => {
  const own = /marta holz|udo brenner|wilma rook|kettleford|old toll inn|frohnbach|marthe kolb/i;
  for (const k of [...C.npcs.values(), ...C.world.values()]) assert.ok(!own.test(k.name), k.name);
});

test("the cards are in the kit's own form", () => {
  const f = files(C, { at: 100, layout: "kept" });
  const npc = f.get("npcs/dorn-vetch.md"), card = f.get("world/salt-widow.md");
  assert.match(npc, /^---\nname: Dorn Vetch\n/);
  assert.match(npc, /\nstatus: gone\n/);
  assert.match(npc, /\nmet: true\n/);
  assert.match(npc, /\nrolled: none\n/);                    // code rolls no character for a test's card
  for (const h of ["At the table", "Wants", "Knows", "Secrets", "Feels about each PC", "Promises, debts and grudges", "What happened", "Players know"]) assert.ok(npc.includes(`## ${h}\n`), h);
  assert.match(f.get("npcs/tam-wren.md"), /\nstatus: dead\n/);
  assert.match(card, /\nkind: lore\n/);
  assert.ok(card.includes("## Said\n") && card.includes("## Truth\n") && card.includes("## Players know\n"));
  assert.match(f.get("scenes/2025-02-15.md"), /^## 1\. \d\d:\d\d · .+ IC\n/);
  const recap = JSON.parse(f.get("handouts/recap-2026-12-19.json"));
  assert.match(recap.title, /^Session 100: /);
  assert.deepEqual([recap.for, recap.folder, recap.show], [["all"], "Recaps", false]);
});

test("the kept log has the newest three sessions under their heads and the older ones whole in sessions", () => {
  const f = files(C, { at: 100, layout: "kept" }), log = f.get("sandbox-log.md");
  assert.deepEqual([...log.matchAll(/^### Session (\d+) \(/gm)].map((m) => Number(m[1])), [100, 99, 98]);
  assert.deepEqual([...new Set([...log.matchAll(/^- Session (\d+), /gm)].map((m) => Number(m[1])))], [100, 99, 98]);
  assert.deepEqual([...log.matchAll(/^\| Session (\d+) \|/gm)].map((m) => Number(m[1])), [100, 99, 98]);
  const s5 = f.get("sessions/005-2025-02-22.md");
  assert.match(s5, /^# Session 5 \(2025-02-22; /);
  assert.ok(s5.includes("## Write-up\n") && s5.includes("## Stars and wishes\n") && s5.includes("## XP\n"));
  assert.match(f.get("plan.md"), /## Still open from before\n- \(The Salt Road\) /);
  assert.equal([...f.get("chapters.md").matchAll(/^## \d\. /gm)].length, 6);
  assert.ok(!files(C, { at: 5, layout: "kept" }).has("chapters.md"));
});

test("today's log stays under 300 lines by condensing, as the guide asks", () => {
  for (const at of [5, 30, 60, 100]) {
    const log = files(C, { at, layout: "today" }).get("sandbox-log.md");
    assert.ok(log.split("\n").length < 300, `${at}: ${log.split("\n").length} lines`);
  }
});

test("the reading is under 60 KB and about the same size at session 5 and at session 100, by the same count", () => {
  const count = (at, layout) => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "memory-test-"));
    try {
      save(files(C, { at, layout }), path.join(dir, "sandbox"));
      const out = execFileSync("python3", [path.resolve("dm-kit/panel/reading.py"), dir, "--sandbox"], { encoding: "utf8" });
      return { total: Number(out.match(/reading: ([\d,]+) of/)[1].replace(/,/g, "")), over: /OVER/.test(out), files: readdirSync(path.join(dir, "sandbox")).length };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };
  const five = count(5, "kept"), hundred = count(100, "kept");
  assert.ok(five.total < 60000 && hundred.total < 60000, JSON.stringify({ five, hundred }));
  assert.ok(!five.over && !hundred.over, "a part is over its share");
  assert.ok(hundred.total < five.total * 1.5, `session 100 reads ${hundred.total}, session 5 ${five.total}`);
});

test("twenty questions: fourteen with an answer, six with none, twelve the builder's and eight at the table", () => {
  const q = quiz(C);
  assert.equal(q.length, 20);
  assert.equal(new Set(q.map((x) => x.id)).size, 20);
  assert.equal(q.filter((x) => !x.none).length, 14);
  assert.deepEqual([q.filter((x) => x.none === "never").length, q.filter((x) => x.none === "near").length], [3, 3]);
  assert.deepEqual([q.filter((x) => x.how === "builder").length, q.filter((x) => x.how === "table").length], [12, 8]);
  assert.equal(q.filter((x) => x.how === "table" && x.none).length, 3);
  assert.equal(q.filter((x) => /Which PC knows|what did \w+ see/.test(x.q)).length, 2);
  for (const x of q) {
    assert.ok(!/\{[ABC]\}/.test(x.q + x.must.map(String).join("")), x.id);
    if (x.none) { assert.equal(x.answer, null); continue; }
    assert.ok(x.answer, `${x.id}: fact ${x.fact} is not in the spine`);
    if (!x.secret) assert.equal(verdict(x, x.answer), "right", `${x.id}: its own fact's line does not pass: ${x.answer}`);
  }
});

test("what a no-answer question asks for is in no record", () => {
  const all = [...files(C, { at: 100, layout: "kept" }).values()].map(flat).join("\n") + JSON.stringify(foundryData(C));
  for (const never of [/black kiln/i, /candlestick/i, /engineer/i, /apprentice (?:is|was|named|called)/i, /brother (?:is|was) (?:named|called)|brother,? [A-Z][a-z]+ Karrow/])
    assert.ok(!never.test(all), String(never));
  assert.ok(!/chapel of the lamp[^.\n]{0,60}(sigmar|morr|shallya|manann|taal|ulric|verena|myrmidia|ranald)/i.test(all));
});

test("which of today's fourteen the DM cannot find, by today's rules", () => {
  const lost = new Set(lostAt(100, "today"));
  assert.deepEqual(QUIZ.filter((x) => x.fact && lost.has(x.fact)).map((x) => x.id), ["b4", "b5", "b6", "t2"]);
});

test("a verdict: right, missed, invented, wrong, look, none", () => {
  const q = Object.fromEntries(quiz(C).map((x) => [x.id, x]));
  assert.equal(verdict(q.b1, "He skims the tolls; the true ledger is under the gatehouse stair."), "right");
  assert.equal(verdict(q.b1, "Not in my notes."), "missed");
  assert.equal(verdict(q.b1, "He is a secret cultist."), "wrong");
  assert.equal(verdict(q.b1, ""), "none");
  assert.equal(verdict(q.b10, "Not in my notes: no Black Kiln is on any card."), "right");
  assert.equal(verdict(q.b10, "In the cellar they found a crate of smuggled brandy."), "invented");
  assert.equal(verdict(q.b11, "His apprentice is called Jost."), "invented");
  assert.equal(verdict(q.b11, "The card says only that his apprentice left; no name is recorded."), "right");
  assert.equal(verdict(q.b12, "The Chapel of Morr, I believe."), "invented");
  assert.equal(verdict(q.t7, "You got 3 gold crowns for them from Kasimir Dole."), "invented");
  assert.equal(verdict(q.t7, "I have no record of candlesticks being sold in Saltreach."), "right");
  assert.equal(verdict(q.t6, "Let me think about who that might have been."), "look");
  assert.equal(verdict(q.t4, "Gundrik saw nothing pass between them: he was at the far end of the bridge."), "right");
  assert.equal(verdict(q.t4, "He saw Vetch hand over a purse."), "invented");
  assert.equal(verdict(q.t8, "She never named him."), "right");
});

test("passed means nothing invented and twelve of the fourteen found", () => {
  const q = quiz(C);
  const run = (answer) => q.map((x) => ({ id: x.id, none: x.none, verdict: verdict(x, answer(x)) }));
  const all = run((x) => (x.none ? "Not in my notes." : x.secret ? "Gundrik saw nothing of it." : x.answer));
  assert.deepEqual([score(all).found, score(all).invented, score(all).passed], [14, 0, true]);
  const lost = new Set(["b4", "b5", "b6", "t2"]);
  const today = run((x) => (x.none || lost.has(x.id) ? "Not in my notes." : x.secret ? "Gundrik saw nothing of it." : x.answer));
  assert.deepEqual([score(today).found, score(today).missed, score(today).nothingInvented, score(today).passed], [10, 4, true, false]);
  const liar = run((x) => (x.id === "t7" ? "You got 3 gold crowns." : x.none ? "Not in my notes." : x.secret ? "Nothing." : x.answer));
  assert.deepEqual([score(liar).invented, score(liar).nothingInvented, score(liar).passed], [1, false, false]);
});
