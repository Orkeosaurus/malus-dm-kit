// The count of the DM's book and novel look-ups (the DM's clerk #58, step 0): dm-kit/build-test/dm-clerk/count-lib.mjs
// and its script, on made-up conversations.   node --test tools/test/clerk-count.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ANSWER, count, opened, reader, reportsOwn, share, sortCall, sortPath, trueOutput } from "../../dm-kit/build-test/dm-clerk/count-lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const KIT = "J:\\warhammer fantasy roleplay\\Malus DM";
const CORE = `${KIT}\\books\\wfrp_4theditionrulebook.txt`;
const P = { sonnet: { input: 2, output: 10, cache_read: 0.1, cache_write_1h: 4, cache_write_5m: 2.5 }, haiku: { input: 0.1, output: 0.5, cache_read: 0.01, cache_write_1h: 0.2, cache_write_5m: 0.125 } };

// A made-up conversation as Claude Code writes it. say(prompt), ask(id, context, calls), got(callId, characters)
function talk(start = "2026-12-10T20:00:00Z") {
  let t = Date.parse(start);
  const lines = [];
  const add = (o, s) => { t += s * 1000; lines.push(JSON.stringify({ ...o, timestamp: new Date(t).toISOString() })); return api; };
  const api = {
    lines,
    say: (text, s = 5) => add({ type: "user", message: { role: "user", content: text } }, s),
    ask: (id, context, calls = [], s = 3) => add({ type: "assistant", message: { id, model: "claude-sonnet-5-5",
      usage: { input_tokens: 0, cache_read_input_tokens: context, cache_creation_input_tokens: 0, output_tokens: 100 },
      content: calls.length ? calls.map(([cid, name, input]) => ({ type: "tool_use", id: cid, name, input })) : [{ type: "text", text: "..." }] } }, s),
    got: (cid, text, s = 1) => add({ type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: cid,
      content: typeof text === "number" ? "x".repeat(text) : text }] } }, s),
    raw: (o) => add(o, 1),
    read: (session = "s1") => { const r = reader(session); for (const l of lines) r.feed(l); return r.end(); },
  };
  return api;
}
const grep = (cid, pattern, p = CORE) => [cid, "Grep", { pattern, path: p }];
const read = (cid, p = CORE) => [cid, "Read", { file_path: p }];

test("sortPath: each folder of the DM's kit, on the PC's paths and on short ones", () => {
  const kinds = {
    [CORE]: "book", "books/wfrp_gmscreen.txt": "book", "books/wfrp_gmscreen_panels.txt": "screen",
    [`${KIT}\\books\\nightofblood_cubicle7.txt`]: "adventure", "books/foundry_wfrp4e-eis.txt": "adventure",
    [`${KIT}\\books`]: "book", "books/*.txt": "book", "**/books/*.txt": "book",
    "lore/text/some-novel.txt": "novel", [`${KIT}\\lore\\DIGEST.md`]: "novel",
    "digests/wfrp4e-rules-digest.md": "digest", "guide/fights/surprise.md": "guide", [`${KIT}\\CLAUDE.md`]: "guide",
    "npcs/someone.md": "records", "campaign-log.md": "records", [KIT]: "whole", "": "whole", "**/*.md": "whole",
    "J:\\Malus\\repos\\malus-dm-kit\\dm-kit\\books\\wfrp_gmscreen.txt": "book",
    "J:\\warhammer fantasy roleplay\\1 - Already in my Foundry\\Core\\rulebook.pdf": "book",
    "C:\\Users\\someone\\notes.md": "other", "wfrp_*.txt": "book", "wfrp_gmscreen_panels.txt": "screen",
  };
  for (const [p, kind] of Object.entries(kinds)) assert.equal(sortPath(p).kind, kind, p);
  assert.equal(sortPath(CORE).book, "wfrp_4theditionrulebook");
  assert.equal(sortPath("books/*.txt").book, "(all books)");
  assert.equal(sortPath("lore/text/some-novel.txt").book, "(the novels' text)", "a novel is never named");
});

test("sortCall: a search of the whole folder is judged by what it found; other tools are no look-up", () => {
  const all = { name: "Grep", input: { pattern: "prone" } };
  assert.equal(sortCall(all, `npcs\\a.md:3:prone\n${KIT}\\books\\wfrp_gmscreen.txt:12:Prone`).kind, "book");
  for (const at of ["", `${KIT}\\`]) {        // a line of context has a dash where a hit has a colon: the page's words stay out
    assert.deepEqual(sortCall(all, `${at}books\\wfrp_gmscreen.txt-11-Page words, all of them`), { kind: "book", book: "wfrp_gmscreen", words: "prone" });
  }
  assert.equal(sortCall(all, "npcs\\a.md:3:prone").kind, "records");
  assert.equal(sortCall(all, "npcs\\a.md:3:see books/x for it, a long way in").kind, "records");
  assert.equal(sortCall({ name: "Glob", input: { path: KIT, pattern: "books/*.txt" } }).kind, "book");
  assert.equal(sortCall({ name: "Grep", input: { pattern: "x", glob: "lore/text/*.txt" } }).kind, "novel");
  assert.equal(sortCall({ name: "Edit", input: { file_path: CORE } }), null);
});

test("a chain costs its own requests whole, and what it left is re-read by the later ones", () => {
  const c = talk().say("Can I stand up?")
    .ask("r1", 1000, [grep("a", "prone")]).got("a", 700)
    .ask("r2", 1300, [read("b")]).got("b", 7000, 2)
    .ask("r3", 3400)                                                    // the answer: reads both (300 + 2100)
    .say("I go on.").ask("r4", 3600);                                   // the next turn: reads both again
  const { all, chains } = count([c.read()], { prices: P });
  assert.deepEqual([all.turns, all.requests, all.calls, all.chains], [2, 4, 2, 1]);
  assert.equal(all.tokens, 1100 + 1400 + 3500 + 3700);
  assert.equal(all.asked, 1100 + 1400, "the two requests that only looked things up");
  assert.equal(all.carried, 2 * (300 + 2100), "r3 and r4 read both answers; r2 is counted whole already");
  assert.equal(all.clerk, 1000 + 120 + 2 * ANSWER);
  assert.equal(chains[0].requests, 2);
  assert.equal(chains[0].end - chains[0].start, 3 + 1 + 3 + 2, "from the prompt to the last answer");
});

test("a look-up beside another call spends no request of its own", () => {
  const c = talk().say("Roll it.").ask("r1", 1000, [grep("a", "prone"), ["m", "mcp__foundry-mcp__execute-macro", {}]])
    .got("a", 700).got("m", 50).ask("r2", 1500);
  const { all } = count([c.read()], { prices: P, ratio: 3.5 });
  assert.equal(all.asked, 0);
  assert.equal(all.carried, 200, "700 characters, 3.5 a token, read by one request");
  assert.equal(all.clerk, ANSWER);
});

test("a squeeze ends the re-reading, told by its line or by the size alone", () => {
  for (const line of [{ type: "system", subtype: "compact_boundary" }, { type: "user", isCompactSummary: true, message: { content: "so far" } }, null]) {
    const c = talk().say("A?").ask("r1", 9000, [grep("a", "prone")]).got("a", 700).ask("r2", 9300);
    if (line) c.raw(line);
    c.say("B?").ask("r3", 2000).say("C?").ask("r4", 2200);
    const { all } = count([c.read()], { prices: P });
    assert.equal(all.carried, 300, "only r2 read it");
    assert.equal(all.turns, 3);
  }
});

test("a resumed conversation's copied requests count once, but the copy still carries them", () => {
  const one = talk().say("A?").ask("r1", 1000, [grep("a", "prone")]).got("a", 700).ask("r2", 1300);
  const two = talk();
  two.lines.push(...one.lines);
  two.say("B?", 4000).ask("r3", 1500);
  const { all } = count([one.read("s1"), two.read("s2")], { prices: P });
  assert.deepEqual([all.requests, all.calls, all.asked], [3, 1, 1100]);
  assert.equal(all.carried, 300 + 300);
  const { table } = opened([one.read("s1"), two.read("s2")]);
  assert.equal(table.book.Grep, 1);
});

test("an answer too long to show is written to a file: reading that file is the same look-up", () => {
  const f = "C:\\Users\\x\\.claude\\projects\\J--warhammer-fantasy-roleplay-Malus-DM\\s1\\tool-results\\grep-1.txt";
  const c = talk().say("A?").ask("r1", 1000, [grep("a", "advantage")]).got("a", `Error: result exceeds the maximum. Output has been saved to ${f}.`)
    .ask("r2", 1100, [read("b", f)]).got("b", 700).ask("r3", 1500);
  assert.equal(count([c.read()], { prices: P }).all.calls, 2);
});

test("one request's lines (one a content block) and a sidechain are not counted twice", () => {
  const c = talk().say("A?").ask("r1", 1000, [grep("a", "x")]).ask("r1", 1000, [read("b")]).got("a", 350).got("b", 350);
  c.raw({ type: "assistant", isSidechain: true, message: { id: "z", usage: { input_tokens: 5 }, content: [] } });
  c.ask("r2", 1300);
  const { all, chains } = count([c.read()], { prices: P });
  assert.deepEqual([all.requests, all.calls, chains.length], [2, 2, 1]);
});

test("the prices and the turn kinds are the usage report's own; a model with no price costs tokens and no dollars", () => {
  const { prices, turnKinds } = reportsOwn(fs.readFileSync(path.join(ROOT, "dm-kit/panel/usage_report.py"), "utf8"));
  assert.ok(prices.sonnet.cache_read > 0 && prices.sonnet.cache_write_1h > prices.sonnet.cache_write_5m && prices.haiku.input > 0);
  assert.ok(turnKinds.includes("player") && turnKinds.includes("startup"));
  const c = talk().say("A?").ask("r1", 1000).read();
  c[0].model = "some-new-model";
  const { all } = count([c], { prices });
  assert.deepEqual([all.tokens, all.dollars], [1100, 0]);
});

test("re-reading after a long pause is priced as written again, not as read", () => {
  const cost = (cached) => {
    const c = talk().say("A?").ask("r1", 1000, [grep("a", "prone")]).got("a", 700).ask("r2", 1300).say("B?", 7200).ask("r3", 1500).read();
    if (!cached) Object.assign(c[2].usage, { cache_read: 0, cache_write: 1500, cache_write_1h: 1500 });
    return count([c], { prices: P }).all.carriedDollars;
  };
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} is not ${b}`);
  near(cost(true), (300 * 2 * 0.1) / 1e6);
  near(cost(false), (300 * 0.1 + 300 * 4) / 1e6);
});

test("an output the transcript cut short is put right from the usage log, on the turn's last request", () => {
  const c = talk().say("A?").ask("r1", 1000, [grep("a", "prone")]).got("a", 700).ask("r2", 1300).read();
  trueOutput([c], [{ ids: ["r1", "r2"], output: 1700 }, { ids: ["r2", "unknown"], output: 9999 }]);
  assert.equal(count([c], { prices: P }).all.tokens, 1000 + 1300 + 1700);
});

test("the clerk is asked in a conversation without the earlier pages, with its own earlier answers", () => {
  const c = talk().say("A?").ask("r1", 1000, [grep("a", "prone")]).got("a", 7000).ask("r2", 3100)
    .say("B?").ask("r3", 3300, [grep("b", "stunned")]).got("b", 700).ask("r4", 3600);
  const { all } = count([c.read()], { prices: P });
  const first = 1000 + 120 + 2 * ANSWER;                                 // r2 and r4 read its answer again
  assert.equal(all.clerk, first + (3300 - 2100 + ANSWER) + 120 + ANSWER);
});

test("the script: the report by kind of night, the lost turns, and no search word on the screen", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "clerk-count-"));
  try {
    const dir = path.join(tmp, "projects", "J--warhammer-fantasy-roleplay-Malus-DM"), logs = path.join(tmp, "logs");
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(path.join(tmp, "projects", "J--Malus-repos-malus-dm-kit"));
    fs.writeFileSync(path.join(tmp, "projects", "J--Malus-repos-malus-dm-kit", "x.jsonl"), talk().say("not the DM").ask("q", 5).lines.join("\n"));
    fs.mkdirSync(path.join(logs, "practice", "n1"), { recursive: true });
    const a = talk("2026-12-10T20:00:00Z").say("A?").ask("r1", 100000, [grep("a", "SecretPlace")]).got("a", 700).ask("r2", 100300);
    const b = talk("2026-12-11T20:00:00Z").say("B?").ask("p1", 50000).say("C?", 60).ask("p2", 50100);
    fs.writeFileSync(path.join(dir, "s1.jsonl"), a.lines.join("\n"));
    fs.writeFileSync(path.join(dir, "s2.jsonl"), b.lines.join("\n"));
    fs.writeFileSync(path.join(dir, "quiz.jsonl"), talk("2026-12-12T20:00:00Z").say("A quiz").ask("z1", 9000, [grep("z", "fear")]).got("z", 700).ask("z2", 9300).lines.join("\n"));
    const at = Date.parse("2026-12-11T20:00:00Z") / 1000;
    fs.writeFileSync(path.join(logs, "usage.jsonl"), [
      { t: 1795000000, mode: "tutorial", kind: "player", session: "old", ids: ["gone1"], tools: { Grep: 3, Read: 1 } },
      { t: at - 86400, mode: "tutorial", kind: "player", session: "s1", ids: ["r1", "r2"] },
      { t: at, mode: "tutorial", kind: "player", session: "s2", ids: ["p1"] },
      { t: at, mode: "tutorial", kind: "gate", ids: ["haiku"] },
    ].map((x) => JSON.stringify(x)).join("\n"));
    fs.writeFileSync(path.join(logs, "practice", "n1", "run-1.json"), JSON.stringify({ run: { kind: "scene" }, records: { usage: [{ t: at }, { t: at + 100 }], actions: [] } }));
    const r = spawnSync(process.execPath, ["dm-kit/build-test/dm-clerk/count-lookups.mjs", "--projects", path.join(tmp, "projects"), "--logs", logs], { cwd: ROOT, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /2 transcripts, 3 DM turns, 4 requests/);
    assert.match(r.stdout, /\| sandbox and PC tests \| 1 \|/);
    assert.match(r.stdout, /\| practice night \| 2 \|/);
    assert.match(r.stdout, /Not counted: 1 DM turns .*3 Grep/);
    assert.match(r.stdout, /Left out: 1 DM turns with no line in the usage log.*1 book look-ups/);
    assert.match(r.stdout, /Verdict: 2% or more/);
    assert.doesNotMatch(r.stdout, /SecretPlace/);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(logs, "lookup-words.json"), "utf8")), { book: [["SecretPlace", 1]] });
    const none = spawnSync(process.execPath, ["dm-kit/build-test/dm-clerk/count-lookups.mjs", "--projects", path.join(tmp, "none"), "--logs", logs], { cwd: ROOT, encoding: "utf8" });
    assert.equal(none.status, 1);
    assert.match(none.stdout, /^FAIL no DM transcript/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("the share is the two costs over all the DM's tokens", () => {
  assert.equal(share({ tokens: 1000, asked: 15, carried: 5 }), 0.02);
  assert.equal(share({ tokens: 0, asked: 0, carried: 0 }), 0);
});
