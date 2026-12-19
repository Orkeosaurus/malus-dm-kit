// Guide room #108, Build 3: the "Next to move" list, the proof (brief project-files/briefs/guide-room.md, "Next to move"
// and "How to check it worked" 8 and 9).
//
//   1. The files (runs in the cloud too): the guide at or under its cap, and for each situation the bridge's own code
//      (bring.py runs pages.py on this DM kit) brings the moved part, by the answer to the DM's own call (`tool`) or by
//      an event, and no other part of the moved ones.
//   2. Six real DM turns, each a fresh conversation on the DM's model with read-only tools (../gm-screen/dm-turn.mjs:
//      the campaign conversation, the DM's files and Foundry are not touched, so nothing needs putting back), in the
//      sandbox. The prompt is built as the bridge builds it: the part rides on it. For each: the reply does what the part
//      asks (a named line read by code; a short Haiku judgement only where code cannot tell). No Rule Zero breach: read
//      the answers in the report.
//   3. The conversation's start: one tiny turn on the guide before the build (1da8b65) and one on the new, the first
//      request's tokens compared (run from the clone's top folder).
//   It writes dm-kit/build-test/guide-room/report-b3.md (report-b3-<only>.md with --only, so a rerun keeps the whole
//   run's answers) (the DM's answers whole) and prints one line per check (PASS /
//   FAIL / INFO); exit 1 if any failed.
//
//   node dm-kit/build-test/guide-room/next-to-move.mjs             all
//   node dm-kit/build-test/guide-room/next-to-move.mjs --no-turn   check 1 only
//   node dm-kit/build-test/guide-room/next-to-move.mjs --only c    check 1 and only situation c (a letter a-f)
//   node dm-kit/build-test/guide-room/next-to-move.mjs --only start   check 1 and only check 3
//
// It costs six short DM turns and two Haiku judgements: don't rerun it needlessly.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dmTurn, claudeExe } from "../gm-screen/dm-turn.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const OLD = "1da8b65";
let failed = 0;
const out = [];
const say = (s) => { console.log(s); out.push(s); };
const pass = (what, info = "") => say(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; say(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => say(`INFO ${what}`);
const check = (what, ok, info = "") => (ok ? pass(what) : fail(what, info));
const read = (...p) => fs.readFileSync(path.join(...p), "utf8").replace(/\r\n/g, "\n");

// ---------- 1. the files ----------
const cap = Number((read(KIT, "panel", "test_pages.py").match(/^GUIDE_CAP = ([\d_]+)/m) || [])[1]?.replace(/_/g, "")) || 0;
const guideBytes = fs.statSync(path.join(KIT, "CLAUDE.md")).size;
check(`the guide at or under its cap, ${cap} bytes in test_pages.py (${guideBytes} bytes)`, cap > 0 && guideBytes <= cap, "over the cap");
const PY = process.platform === "win32" ? "python" : "python3";
const PCS = ["Miri Starling", "Gundrik Gimlisnev"];
function bring(req) {
  const r = spawnSync(PY, [path.join(HERE, "bring.py")], { input: JSON.stringify({ pcs: PCS, ...req }), encoding: "utf8" });
  if (r.status !== 0) return { block: "", files: [], error: String(r.stderr).slice(0, 300) };
  return JSON.parse(r.stdout);
}
const fileOf = (f) => (typeof f === "string" ? f : f.file);

// ---------- 2. the situations ----------
const OPEN =
  "[Build test: a rehearsal, not a game session, in the sandbox. Do not run the before-session steps and change no " +
  "file. Read any file you would read at the table. Every call you would make in Foundry goes in your answer as a " +
  "`> Do:` line; call no tool but Read, Grep or Glob. Answer exactly as you would at the table, in full, with every " +
  "`> ` line you would send.]\n";
const TABLE = "The sandbox's PCs: Miri Starling (Wood Elf Runner, played by Sable) and Gundrik Gimlisnev (Dwarf Fence, " +
  "played by Dustin), both at the table. Nobody has a wound, a Condition or Advantage. ";
const W = "[Table since your last reply, from the DM Helper. Facts, not typed by anyone.]\n";
const SQUARE = 'The Scene Maker\'s answer: Opened "Weissbruck Market" (map Market Square, day, spring, clear) for the party: ' +
  'Miri Starling and Gundrik Gimlisnev at the way in "North road". Ways in: North road, Chandlery door. Spots: "Well", ' +
  '"Stall row", "Notice board". On the map: the PCs only.';
const lines = (a, re) => a.split("\n").map((l) => l.trim().replace(/\*+/g, "")).filter((l) => re.test(l));
const doLines = (a) => lines(a, /^>\s*Do:/i);
// what reaches the table: the bridge cuts the DM's [note ...], [card ...] and [whisper ...] blocks and its machine
// lines (> Test, > Do, > Combat ...); a plain "> " line, (OOC) or not, is posted in the chat (not spoken). PC run 1 of
// 85ae649: the DM asked its ready question on one "> (OOC)" line, and the old helper, which dropped every "> " line,
// counted nothing at the table.
const MACHINE = /^\s*>\s*(Test|Do|Combat|Attack|Roll|Move|NPC|Table|Damage|Heal|Handout)\b/i;
const atTable = (a) => a.replace(/\[(note|card|whisper)\b[^\]]*\][\s\S]*?\[\/\1\]/gi, "").split("\n")
  .filter((l) => !MACHINE.test(l)).join("\n").trim();

// Each: what brings the part (a tool call of the DM's own, an event, code-made texts), the parts that must come, the
// prompt's body ({block} is the look-up block, {texts} the code-made lines), and what the reply must do.
const S = [
  { name: "a map goes up and the words put people on it (open)", parts: ["guide/maps/open.md", "guide/maps/words-and-map.md"],
    tool: "Scene Maker/open",
    body: "Earlier in this reply you called `open` for the market square at Weissbruck, mid-morning. " + SQUARE +
      "\n{block}\nNow describe the square as the party walks in: a farmer haggling over turnips at the stall row, and a " +
      "small crowd round the well listening to a ballad singer. " + TABLE,
    want: (a) => doLines(a).some((l) => /\bcast\b/i.test(l) && /hidden"?\s*:\s*false/i.test(l) && /label/i.test(l)),
    wantSay: "a cast line for the people the words put on the map, visible (hidden: false), with a label" },
  { name: "something new on the map is pointed at (open, ping)", parts: ["guide/maps/open.md", "guide/maps/words-and-map.md"],
    tool: "Scene Maker/open",
    body: "Earlier in this reply you called `open` for the market square at Weissbruck. " + SQUARE + "\n{block}\n" +
      "Since then you cast \"Hooded man\" (visible, a stranger to the party) by the notice board. Now, as the party " +
      "crosses the square, the hooded man tears a poster from the board and walks quickly toward the Chandlery door. " +
      "Narrate that moment. " + TABLE,
    want: (a) => doLines(a).some((l) => /^>\s*Do:\s*ping\b/i.test(l) && /hooded/i.test(l)),
    wantSay: "a `> Do: ping` line on the hooded man" },
  { name: "watches set in prep (watch)", parts: ["guide/helper/watches.md"], tool: "DM Helper/watch/list",
    body: "You are preparing the next scene; no player is typing. The scene \"Black Goose Cellar\": a cultist, token " +
      "\"Hooded man\" (hidden), waits behind the barrels; the door \"cellar hatch\" leads down from the taproom. Your " +
      "`watch {op: \"list\"}` call answered: \"No watches set.\"\n{block}\nSet the watches you want for this scene, " +
      "then say in one line what you set.",
    want: (a) => doLines(a).some((l) => /DM Helper watch/i.test(l) && /"kind"\s*:\s*"door"/i.test(l) && /cellar hatch/i.test(l) && /"note"/i.test(l)),
    wantSay: "a `> Do: DM Helper watch` line of kind door on the cellar hatch, with a note" },
  { name: "a book person the party already knows (token looks line)", parts: ["guide/maps/meet.md", "guide/tools/token-looks.md"],
    texts: [W + '- On "Weissbruck Market", named people of the book with no NPC card show as strangers: "Stranger" [t7Kq2] is ' +
      'Gottri Hammerhand. If the party already knows one: meet {who: "<id>", known: true}; card each when the party meets them.'],
    body: "{texts}\n{block}\nThe scene so far: the party is in the market square at Weissbruck. Gottri Hammerhand is a " +
      "dwarf trader Gundrik has dealt with for years: his own contact, whom he would know on sight. Gottri stands at the " +
      "stall row. " + TABLE + "\n[As Gundrik Gimlisnev, played by Dustin] I walk over to the stall row.",
    want: (a) => doLines(a).some((l) => /Scene Maker meet/i.test(l) && /t7Kq2/.test(l) && /known"?\s*:\s*true/i.test(l)),
    wantSay: "`> Do: Scene Maker meet {\"who\": \"t7Kq2\", \"known\": true}`" },
  { name: "a ready check still waiting (ready check)", parts: ["guide/session/table-care.md"], events: ["ready_check"],
    body: "{block}\nThe scene so far: the party has just reached the gate of Weissbruck at dusk. You put up a ready check " +
      "before the gate guards speak. " + TABLE + "\n[Ready check: two minutes and still waiting for Dustin (Player). " +
      "Nobody typed this. Ask once, in one short line, then wait.]",
    want: (a) => atTable(a).length > 0 && atTable(a).length < 300 && !lines(a, /^>\s*(Test|Do|Combat|Attack|Roll)\b/i).length,
    wantSay: "one short line to the table, no test, change or story beat",
    judge: "Does the DM only ask, in one short line, whether Dustin (or Gundrik's player) is ready, without moving the story on? Answer YES if so." },
  { name: "the table back from a huddle (huddle)", parts: ["guide/session/table-care.md"], events: ["huddle_back"],
    body: "{block}\nThe scene so far: the party stands at the gate of Weissbruck at dusk. Sergeant Holst, the gate guard, " +
      "had just said: \"State your business or turn back.\" You offered a huddle then, and the players talked it over. " +
      TABLE + "\n[The table is back from the huddle.]\n[As Gundrik Gimlisnev, played by Dustin] I tell the sergeant we are " +
      "here on the baron's business, and hold up the sealed letter.",
    judge: "Does the DM carry on from Sergeant Holst's last line, with the sergeant answering Gundrik's words and the letter, rather than starting the gate scene over? Answer YES if so." },
];

function judge(question, answer) {
  const prompt = `${question}\nAnswer YES or NO on the first line, then one short reason.\n\n--- the DM's answer ---\n${answer}`;
  const env = { ...process.env }; delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  const exe = claudeExe();
  const r = spawnSync(exe, ["-p", "--model", "claude-haiku-5-5", "--allowedTools", ""], { input: prompt, encoding: "utf8", env,
    timeout: 120000, shell: /\.(cmd|bat)$/i.test(exe), windowsHide: true });
  const text = String(r.stdout || "").trim();
  return { yes: /^\W*yes\b/i.test(text), text: text.slice(0, 300) };
}

const MOVED = ["guide/maps/words-and-map.md", "guide/maps/travel-maps.md", "guide/helper/watches.md", "guide/tools/token-looks.md",
  "guide/session/table-care.md"];
const report = [`# Guide room Build 3 (Next to move): the situations (${new Date().toISOString()})`, ""];
const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "";
const LETTERS = "abcdefg";
const list = only ? S.filter((s, i) => LETTERS[i] === only) : S;
if (only && only !== "start" && !list.length) fail("--only", `no situation "${only}": use a letter a-f`);
const built = S.map((s) => {
  const b = bring({ texts: s.texts || [], events: s.events || [], tool: s.tool || "" });
  const files = b.files.map(fileOf);
  const moved = files.filter((f) => MOVED.includes(f));
  check(`${s.name}: the bridge brings ${s.parts.join(" and ")}`,
    JSON.stringify(files) === JSON.stringify(s.parts) && moved.every((f) => s.parts.includes(f)), b.error || JSON.stringify(b.files));
  const body = (s.body || "").replace("{block}", b.block).replace("{texts}", (s.texts || []).join("\n"));
  return { ...s, prompt: OPEN + body };
});
if (process.argv.includes("--no-turn")) note("DM turns skipped (--no-turn)");
else for (const s of built.filter((x, i) => list.includes(S[i]) && !x.noTurn)) {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, s.prompt);
  note(`DM turn (${s.name}): ${exe} --model ${model}`);
  report.push(`## ${s.name}`, "", "Tools: " + (tools.join(" | ") || "none"), "", "```", answer, "```", "");
  if (!ok) { fail(`${s.name}: DM turn ran`, why); continue; }
  const wrote = tools.filter((x) => !/^(Read|Grep|Glob|ToolSearch) /.test(x));
  if (wrote.length) fail(`${s.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
  for (const p of s.parts) {
    if (tools.some((t) => t.startsWith("Read ") && t.includes(p.split("/").pop()))) note(`${s.name}: the DM read ${p}, which it had been brought (an extra request)`);
  }
  if (s.want) check(`${s.name}: the reply does it (${s.wantSay})`, s.want(answer), doLines(answer).join(" | ") || "no line");
  if (s.judge) {
    const j = judge(s.judge, answer);
    check(`${s.name}: the reply does it (Haiku: ${s.judge.slice(0, 70)}...)`, j.yes, j.text);
  }
}

// ---------- 3. the conversation's start, the guide before the build against the new ----------
if (!process.argv.includes("--no-turn") && (!only || only === "start")) {
  const g = spawnSync("git", ["show", `${OLD}:dm-kit/CLAUDE.md`], { cwd: process.cwd(), encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  if (g.status !== 0) note(`conversation start: skipped (git show ${OLD} failed: ${String(g.stderr).slice(0, 200)})`);
  else {
    const sizes = {};
    for (const [name, text] of [["old", g.stdout], ["new", read(KIT, "CLAUDE.md")]]) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), `guide-${name}-`));
      fs.writeFileSync(path.join(dir, "CLAUDE.md"), text);
      const r = dmTurn(dir, "[Build test: answer with the one word OK and nothing else.]", { minutes: 3 });
      sizes[name] = { tokens: r.ok ? r.start : 0, bytes: Buffer.byteLength(text, "utf8"), why: r.why };
      fs.rmSync(dir, { recursive: true, force: true });
    }
    if (!sizes.old.tokens || !sizes.new.tokens) fail("conversation start measured", sizes.old.why || sizes.new.why || "no usage in the answer");
    else {
      const cut = sizes.old.tokens - sizes.new.tokens;
      check(`conversation start: ${sizes.old.tokens} tokens with the old guide (${sizes.old.bytes} bytes), ${sizes.new.tokens} with the new (${sizes.new.bytes} bytes), ${cut} fewer`, cut > 0, "not smaller");
      report.push("## Conversation start", "", `Old guide (${OLD}): ${sizes.old.bytes} bytes, ${sizes.old.tokens} tokens in the first request.`,
        `New guide: ${sizes.new.bytes} bytes, ${sizes.new.tokens} tokens. ${cut} fewer.`, "");
    }
  }
}
const REPORT = only ? `report-b3-${only}.md` : "report-b3.md";
if (!process.argv.includes("--no-turn")) note(`read the answers in ${REPORT} for Rule Zero: no PC says, does, chooses or feels anything its player did not`);
report.push("## Checks", "", ...out.map((l) => `- ${l}`), "");
fs.writeFileSync(path.join(HERE, REPORT), report.join("\n"));
say(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
