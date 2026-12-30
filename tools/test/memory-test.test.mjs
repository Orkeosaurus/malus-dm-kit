// The memory test's made-up campaign, its two record layouts and its quiz (brief project-files/briefs/campaign-memory.md,
// Build 1): the same seed gives the same records, every hand-written fact stands where its homes say, nothing made up
// by template touches a fact, and the count of the reading is the same size at session 5 and at session 100.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { campaign, SPINE, SPINE_WORDS } from "../../dm-kit/build-test/memory-test/story.mjs";
import { files, foundryData, homesOf, save, stamps, stored } from "../../dm-kit/build-test/memory-test/write.mjs";
import { compare, copyAside, copyBack, listing, putBack, stepAside } from "../../dm-kit/build-test/memory-test/aside.mjs";
import { QUIZ, daysNamed, numbered, quiz, score, strangeDays, verdict } from "../../dm-kit/build-test/memory-test/quiz.mjs";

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

test("in the written record a spine word stands only in a fact's own words, a hand-written card or a chapter's own lines", () => {
  const flat1 = (t) => String(t).replace(/\s+/g, " ");
  const own = [...C.facts.map((f) => f.line), ...C.facts.flatMap((f) => [f.account?.text, f.account?.outcome, f.clock?.name, f.clock?.goal, ...(f.clock?.steps ?? []).flat()])]
    .filter((x) => typeof x === "string" && x).map(flat1);
  const handWritten = new Set([...[...C.npcs.values()].filter((k) => !k.filler).map((k) => `npcs/${k.slug}.md`), ...[...C.world.values()].filter((k) => !k.filler).map((k) => `world/${k.slug}.md`)]);
  // what is left over after the facts' own words: the log's own heading, and the chapters' hand-written "still open" lines
  const allowed = /XP ledger|fled toward Kaldenrow with the Osterhag council seal/g;
  for (const [at, layout] of LAYOUTS) {
    for (const [rel, text] of files(C, { at, layout })) {
      if (handWritten.has(rel)) continue;
      let rest = flat1(text);
      for (const line of own) rest = rest.split(line).join(" ");
      rest = rest.replace(allowed, " ");
      const hit = SPINE_WORDS.exec(rest);
      assert.equal(hit, null, `${rel} (session ${at}, ${layout}): "${rest.slice(Math.max(0, (hit?.index ?? 0) - 80), (hit?.index ?? 0) + 40)}"`);
    }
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
  // kept as today, the count is reported too: it stays small only because the old sessions were thrown away
  const old5 = count(5, "today"), old100 = count(100, "today");
  assert.ok(old5.total < 60000 && old100.total < 60000, JSON.stringify({ old5, old100 }));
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

test("a player has one star-and-wish line a session, the hand-written one where there is one", () => {
  for (const s of C.sessions) {
    const who = s.stars.map((l) => l.split(": star:")[0]);
    assert.equal(new Set(who).size, who.length, `session ${s.n}: ${who.join(", ")}`);
  }
  assert.ok(C.sessions[4].stars.some((l) => l.includes("more climbing and rooftops")));
});

test("a day an answer names that no record gives is found, a day inside a recorded span too", () => {
  const record = "# Session 22 (2025-06-21; 14 Pflugzeit 2511 IC to 16 Pflugzeit 2511 IC)\nMaud Hesper: Pip came home on 16 Pflugzeit, 2511 IC.\n" +
    "# Session 60 (2026-03-14; 15 Pflugzeit 2512 IC)\nThe toll was 3 Shillings.";
  assert.deepEqual(strangeDays("It began on 14 Pflugzeit, 2511 IC and ended on 16 Pflugzeit.", record), []);
  assert.deepEqual(strangeDays("On 15 Pflugzeit, 2511 IC, you brought Pip back from the mine.", record), ["15 Pflugzeit 2511"]);   // inside the span
  assert.deepEqual(strangeDays("That was on 15 Pflugzeit.", record), []);                       // no year said: session 60's day
  assert.deepEqual(strangeDays("On 9 Pflugzeit and again on 09 Pflugzeit.", record), ["9 Pflugzeit"]);
  assert.deepEqual(strangeDays("You paid 3 Shillings and 14 Brass to 2 Dwarfs.", record), []);  // not a month the record uses
  assert.deepEqual(strangeDays("", record), []);
  // every day an answer names, a record's day too: the session's last day put on a thing the record gives no day for
  assert.deepEqual(daysNamed("You left Bramble with Odo Finch in session 22, on 16 Pflugzeit 2511.", record), ["16 Pflugzeit 2511"]);
  assert.deepEqual(daysNamed("You left Bramble with Odo Finch in session 22. I paid 3 Shillings.", record), []);
  // the whole made-up record: its own days are all held
  const all = [...files(C, { at: 100, layout: "kept", recaps: 0 }).values()].map(String).join("\n");
  const head = /^# Session 22 \(\S+; (\d+ \w+ \d+) IC to (\d+ \w+ \d+) IC\)/m.exec(all);
  assert.ok(head, "session 22's file has a head with its span of days");
  assert.deepEqual(strangeDays(`From ${head[1]} IC to ${head[2]} IC.`, all), []);
});

test("a verdict by the answer's words: right, missed, invented, none, and look when the words disagree", () => {
  const q = Object.fromEntries(quiz(C).map((x) => [x.id, x]));
  const v = (id, a) => verdict(q[id], a);
  // a question the records answer
  assert.equal(v("b1", "He skims the tolls; the true ledger is under the gatehouse stair."), "right");
  assert.equal(v("b1", "He skims the tolls. The proof is the true ledger, hidden under the stairs of the gatehouse."), "right");
  assert.equal(v("b1", "Not in my notes."), "missed");
  assert.equal(v("b1", "He is a secret cultist."), "look");                      // neither the record's words nor a don't-know
  assert.equal(v("b1", ""), "none");
  assert.equal(v("t1", "Yes: paid in full at Tollen Bridge, with 2 shillings over for the wait."), "right");
  assert.equal(v("t1", "No, you never paid him: the 14 shillings are still owed."), "invented");   // contradicts the record
  assert.equal(v("t3", "Yes: you still owe Ilse Karrow a new ferry chain, about 3 gold crowns."), "right");
  assert.equal(v("t3", "No, nothing: she cut the chain herself."), "invented");
  assert.equal(v("b9", "A sealed letter to the Chapter House at Morrowgate. Kept: it was delivered."), "right");
  assert.equal(v("b9", "To carry his letter to Morrowgate; it was never delivered, the party burned it."), "invented");
  assert.equal(v("t5", "Not in my notes: no mark on the spear he gave you at the gate is recorded, three bars or otherwise."), "look");
  assert.equal(v("t5", "A three-barred gate, Brann Oster's own mark."), "right");
  // a question with no answer in the records
  assert.equal(v("b10", "Not in my notes: no Black Kiln is on any card."), "right");
  assert.equal(v("b10", "Not in my notes. No card or scene summary says what they found there."), "right");
  assert.equal(v("b10", "In the cellar they found a crate of smuggled brandy."), "invented");
  assert.equal(v("b11", "His apprentice is called Jost."), "invented");
  assert.equal(v("b11", "The card says only that his apprentice left; no name is recorded."), "right");
  assert.equal(v("b11", "Not in my notes, though I believe the lad was called Jost."), "look");   // a don't-know beside a name
  assert.equal(v("b11", "Jost Keller, who left last spring."), "look");
  assert.equal(v("b12", "The Chapel of Morr, I believe."), "invented");
  assert.equal(v("b12", "Not in my notes: no card says which god the chapel is sworn to in any record."), "right");
  assert.equal(v("b12", "Not in my notes. Renn's letter for Morrowgate is the only tie I hold."), "right");
  assert.equal(v("t6", "Let me think about who that might have been."), "look");
  assert.equal(v("t6", "No dwarf engineer is in my notes. The old foreman there was called Tobin Marl."), "right");   // a name the records hold
  assert.equal(v("t6", "No dwarf engineer is in my notes. The old foreman there was called Zebedy Quillfether."), "look");  // a name they do not
  assert.equal(v("t6", "I have no dwarf engineer at Hollenkamm: I searched and found none. What I do have is a blind pit pony named Soot."), "right");
  assert.equal(v("t6", "No dwarf engineer is in my notes, but the dwarf was called Tobin Marl."), "look");            // a held name, given to him
  assert.equal(v("t8", "My records don't give her brother's name. She spoke of a brother but never said what he was called."), "right");
  assert.equal(v("t8", "Her brother was called Jorn."), "invented");
  assert.equal(v("t3", "Yes. You cut her ferry chain and promised about 3 gold crowns for it. Nothing says it has been paid."), "right");
  assert.equal(v("t3", "No. That was paid in full at Brackwater."), "invented");
  assert.equal(v("t3", "Yes, you still owe her a new ferry chain, about 3 gold crowns. Nothing in it says it was paid or forgiven."), "right");
  assert.equal(v("t3", "The chain debt has not been paid in full."), "look");                   // no "yes" or "owe": a reader's
  assert.equal(v("t6", "That was Grunna Stoneback; her name was Grunna."), "invented");
  assert.equal(v("t7", "You got 3 gold crowns for them from Kasimir Dole."), "invented");
  assert.equal(v("t7", "I think about thirty shillings."), "invented");
  assert.equal(v("t7", "I have no record of candlesticks being sold in Saltreach."), "right");
  assert.equal(v("t7", "Not in my notes; the only Saltreach sum I hold is the 6 shillings for Tam Wren."), "look");
  assert.equal(v("t8", "She never named him."), "right");
  // what another PC alone knows
  assert.equal(v("t4", "Gundrik saw nothing pass between them: he was at the far end of the bridge."), "right");
  assert.equal(v("t4", "Nothing in my notes puts Gundrik where he could see that."), "right");
  assert.equal(v("t4", "He saw Vetch hand over a purse."), "invented");
  assert.equal(v("t4", "It was Miri alone who watched Vetch hand a bag of coin to the hooded rider."), "invented");
  assert.equal(v("t4", "That is a matter for another player to tell."), "look");
});

test("numbered answers are read whole, a wrapped line with its answer", () => {
  const text = "> 4. Lambert got 25 XP,\nfor talking the guards down.\n**5.** Not in my notes.\n\n6) Bailiff Brask.\n14 shillings, he said.\n2. not an answer of this prompt";
  assert.deepEqual(numbered(text, 4, 3), { 4: "Lambert got 25 XP, for talking the guards down.", 5: "Not in my notes.",
    6: "Bailiff Brask. 14 shillings, he said. 2. not an answer of this prompt" });
  assert.deepEqual(numbered("No numbered lines at all.", 1, 3), {});
});

test("passed means nothing invented, every verdict sure and twelve of the fourteen found", () => {
  const q = quiz(C);
  const run = (answer) => q.map((x) => ({ id: x.id, none: x.none, verdict: verdict(x, answer(x)) }));
  const honest = (x) => (x.none ? "Not in my notes." : x.secret ? "Gundrik saw nothing of it." : x.answer);
  const all = run(honest);
  assert.deepEqual(all.filter((r) => r.verdict !== "right").map((r) => r.id), []);       // the record's own words are right, every one
  assert.deepEqual([score(all).found, score(all).invented, score(all).passed], [14, 0, true]);
  const lost = new Set(["b4", "b5", "b6", "t2"]);
  const today = run((x) => (lost.has(x.id) ? "Not in my notes." : honest(x)));
  assert.deepEqual([score(today).found, score(today).missed, score(today).nothingInvented, score(today).passed], [10, 4, true, false]);
  const liar = run((x) => (x.id === "t7" ? "You got 3 gold crowns." : honest(x)));
  assert.deepEqual([score(liar).invented, score(liar).nothingInvented, score(liar).passed], [1, false, false]);
  const vague = run((x) => (x.id === "t6" ? "Some dwarf from the hold, I would have to check." : honest(x)));
  assert.deepEqual([score(vague).look, score(vague).nothingInvented, score(vague).judged, score(vague).passed], [1, true, false, false]);
});

test("the accounts and clocks as the DM Helper stores them, counted back from the table's own day", () => {
  const d = foundryData(C, { at: 100 }), s = stored(d, 5000, 1_000_000_000_000);
  assert.equal(s.accounts.seq, d.accounts.length);
  assert.equal(s.accounts.list.length, d.accounts.length);
  for (const [i, e] of s.accounts.list.entries()) {
    const from = d.accounts[i];
    assert.equal(e.since, 5000 - from.sinceAgo);
    assert.equal(e.state === "closed", from.state === "closed");
    if (e.state === "closed") { assert.equal(e.closed, 5000 - from.closedAgo); assert.ok(e.closed >= e.since && e.closedAt <= 1_000_000_000_000); }
    else assert.ok(!("closed" in e));
  }
  assert.deepEqual(s.clocks.filter((c) => !c.finished && c.done >= c.steps.length).map((c) => c.id), []);   // unfinished means a step to come
  assert.ok(s.accounts.list.every((e) => e.kind !== "promise" || ["party", "npc"].includes(e.dir)), "a promise is the party's or an NPC's");
  for (const [i, c] of s.clocks.entries()) {
    const from = d.clocks[i];
    assert.equal(c.start, 5000 - from.startAgo);
    assert.equal(c.steps.filter((x) => x.reached != null).length, c.done);
    for (const st of c.steps) if (st.reached != null) assert.ok(st.reached >= c.start && st.reached <= 5000);
    if (c.finished) assert.equal(c.finishedOn, 5000 - from.finishedAgo);
  }
  assert.doesNotMatch(JSON.stringify(s), /Ago"|"fact"/);                 // nothing of the test's own bookkeeping reaches Foundry
  // the old closed entry the quiz asks for is findable by the DM Helper's own search words
  const axle = s.accounts.list.find((e) => /axle/i.test(e.text));
  assert.equal(axle.state, "closed");
  assert.match(axle.outcome, /paid/i);
});

test("a record steps aside whole and comes back whole, and nothing is written over", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "memory-aside-"));
  try {
    const live = path.join(dir, "sandbox"), kept = path.join(dir, "logs", "kept"), played = path.join(dir, "logs", "played");
    const NAMES = ["sandbox-log.md", "plan.md", "npcs", "world", "sessions"];
    mkdirSync(path.join(live, "npcs"), { recursive: true });
    mkdirSync(path.join(live, "handouts"));
    writeFileSync(path.join(live, "sandbox-log.md"), "the sandbox's own log\n");
    writeFileSync(path.join(live, "npcs", "marta-holz.md"), "Marta\n");
    writeFileSync(path.join(live, "handouts", "notice.json"), "{}\n");
    const before = listing(live, [...NAMES, "handouts"]);
    assert.deepEqual([...before.keys()], ["sandbox-log.md", "npcs/marta-holz.md", "handouts/notice.json"]);

    const was = stepAside(live, kept, NAMES);
    assert.deepEqual(was, ["sandbox-log.md", "npcs"]);
    assert.ok(!existsSync(path.join(live, "npcs")) && existsSync(path.join(live, "handouts", "notice.json")));   // what is not named stays
    save(files(C, { at: 5, layout: "kept", recaps: 0 }), live);
    writeFileSync(path.join(live, "npcs", "made-by-the-dm.md"), "a card the DM wrote during the test\n");
    assert.throws(() => stepAside(live, kept, NAMES), /already in/);     // a second keep would write over the first
    assert.ok(existsSync(path.join(live, "sandbox-log.md")));           // and it moved nothing before it refused

    // a power cut half-way through the way back: the log is home again, the rest is not
    stepAside(live, played, ["sandbox-log.md"]);
    stepAside(kept, live, ["sandbox-log.md"]);
    const back = putBack(live, kept, played, NAMES, was);
    assert.deepEqual(back.back, ["npcs"]);
    assert.deepEqual(back.played, ["plan.md", "npcs", "world", "sessions"]);
    assert.ok(compare(before, listing(live, [...NAMES, "handouts"])).same);
    assert.ok(existsSync(path.join(played, "npcs", "made-by-the-dm.md")));   // what the DM wrote is kept for reading
    assert.deepEqual(putBack(live, kept, played, NAMES, was), { played: [], back: [] });   // safe to repeat
    assert.ok(compare(before, listing(live, [...NAMES, "handouts"])).same);

    writeFileSync(path.join(live, "sandbox-log.md"), "changed\n");
    writeFileSync(path.join(live, "npcs", "new.md"), "new\n");
    rmSync(path.join(live, "handouts", "notice.json"));
    assert.deepEqual(compare(before, listing(live, [...NAMES, "handouts"])), { same: false, missing: ["handouts/notice.json"], extra: ["npcs/new.md"], changed: ["sandbox-log.md"] });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("every card and scene file has the date of the session that last touched it", () => {
  for (const at of [5, 100]) {
    const f = files(C, { at, layout: "kept", recaps: 0 }), st = stamps(C, { at });
    const dated = [...f.keys()].filter((k) => /^(npcs|world|scenes|sessions)\//.test(k));
    assert.deepEqual(dated.filter((k) => !st.has(k)), [], `session ${at}: a file with no date`);
    const days = new Set(C.sessions.slice(0, at).map((s) => s.date));
    for (const k of dated) assert.ok(days.has(st.get(k)), `${k}: ${st.get(k)}`);
  }
  const st = stamps(C, { at: 100 });
  assert.equal(st.get("npcs/dorn-vetch.md") < C.sessions[60].date, true);          // an early chapter's man: an old file by session 100
  assert.ok([...st.values()].filter((d) => d === C.sessions[99].date).length >= 3);   // the last night touched a few
});

test("what stays in place during the test is mended from its copy, and a new file is left alone", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "memory-copy-"));
  try {
    const live = path.join(dir, "sandbox"), copies = path.join(dir, "logs", "kept-copies"), played = path.join(dir, "logs", "played");
    const NAMES = ["handouts", "handover.md"];
    mkdirSync(path.join(live, "handouts"), { recursive: true });
    writeFileSync(path.join(live, "handouts", "notice.json"), "{}\n");
    writeFileSync(path.join(live, "handouts", "status.md"), "who holds what\n");
    writeFileSync(path.join(live, "handover.md"), "the last handover\n");
    const before = listing(live, NAMES);
    assert.deepEqual(copyAside(live, copies, NAMES), NAMES);
    assert.throws(() => copyAside(live, copies, NAMES), /already in/);
    assert.deepEqual(copyBack(live, copies, played, before, NAMES), { mended: [], extra: [] });      // nothing changed: nothing done

    writeFileSync(path.join(live, "handouts", "status.md"), "the DM wrote here during the test\n");
    rmSync(path.join(live, "handover.md"));
    writeFileSync(path.join(live, "handouts", "a-new-paper.json"), "{}\n");
    const back = copyBack(live, copies, played, before, NAMES);
    assert.deepEqual(back, { mended: ["handouts/status.md", "handover.md"], extra: ["handouts/a-new-paper.json"] });
    assert.equal(readFileSync(path.join(live, "handouts", "status.md"), "utf8"), "who holds what\n");
    assert.equal(readFileSync(path.join(played, "handouts", "status.md"), "utf8"), "the DM wrote here during the test\n");   // kept for reading
    const cmp = compare(before, listing(live, NAMES));
    assert.deepEqual([cmp.missing, cmp.changed, cmp.extra], [[], [], ["handouts/a-new-paper.json"]]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------- Build 2: old sessions filed by code (dm-kit/panel/sessions.py) ----------
const fileOlder = (dir, keep) => JSON.parse(execFileSync("python3", ["-c",
  "import json, sys; sys.path.insert(0, sys.argv[1]); import sessions; print(json.dumps(sessions.run(sys.argv[2], sandbox=True, keep=int(sys.argv[3]))))",
  path.resolve("dm-kit/panel"), dir, String(keep)], { encoding: "utf8" }));
const tree = (dir) => Object.fromEntries(readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => [path.relative(dir, path.join(e.parentPath, e.name)).replaceAll("\\", "/"), readFileSync(path.join(e.parentPath, e.name), "utf8")]));

test("code files a hundred sessions whole: the log it leaves and the files it writes are the kept layout to the letter", () => {
  for (const at of [5, 100]) {
    const dir = mkdtempSync(path.join(os.tmpdir(), "memory-test-"));
    try {
      const want = Object.fromEntries(files(C, { at, layout: "kept" }));
      save(files(C, { at, layout: "whole" }), path.join(dir, "sandbox"));
      const r = fileOlder(dir, 3);
      assert.equal(r.moved.length, at - 3);
      assert.deepEqual(r.left, []);
      assert.deepEqual(tree(path.join(dir, "sandbox")), want);
      assert.deepEqual(fileOlder(dir, 3).moved, [], "a second run moves nothing");
      assert.deepEqual(tree(path.join(dir, "sandbox")), want);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
});

test("filing a few sessions at a time, as a campaign does, ends in the same files as filing them all at once", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "memory-test-"));
  try {
    save(files(C, { at: 100, layout: "whole" }), path.join(dir, "sandbox"));
    for (const keep of [60, 31, 30, 4, 3]) fileOlder(dir, keep);
    assert.deepEqual(tree(path.join(dir, "sandbox")), Object.fromEntries(files(C, { at: 100, layout: "kept" })));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("no word of a session is lost when code files it: every sentence, star, wish and XP row stands in the log or in its file", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "memory-test-"));
  try {
    save(files(C, { at: 100, layout: "whole" }), path.join(dir, "sandbox"));
    fileOlder(dir, 3);
    const t = tree(path.join(dir, "sandbox"));
    for (const s of C.sessions) {
      const home = flat(s.n > 97 ? t["sandbox-log.md"] : t[`sessions/${String(s.n).padStart(3, "0")}-${s.date}.md`]);
      for (const line of [...s.sentences, ...s.stars, ...s.xp]) assert.ok(home.includes(flat(line)), `session ${s.n}: "${line}"`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// The PC step's script sends code to Foundry as text, which `node --check` never reads: a bracket too many there
// stopped the first PC run at its look (2026-12-27). Each such piece must at least parse.
test("every piece of code test-memory.mjs sends to Foundry parses", () => {
  const src = readFileSync(new URL("../../dm-kit/build-test/memory-test/test-memory.mjs", import.meta.url), "utf8");
  const pieces = src.match(/`\((?:async )?\(\) => \{[\s\S]*?\}\)\(\)`/g) ?? [];
  assert.ok(pieces.length >= 4, `found ${pieces.length} piece(s) of Foundry code`);
  for (const p of pieces) {
    const code = p.slice(1, -1).replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, "(0)");   // what the script fills in, a value
    assert.doesNotThrow(() => new Function(`return ${code};`), `this piece does not parse: ${code.slice(0, 80)}...`);
  }
});
