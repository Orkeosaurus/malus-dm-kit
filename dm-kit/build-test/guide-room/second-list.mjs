// Guide room #108, Build 4: the second "Next to move" list, the proof (brief project-files/briefs/guide-room.md,
// "Build 4 as built").
//
//   1. The files (runs in the cloud too): the guide at or under its cap, and for each situation the bridge's own code
//      (bring.py runs pages.py on this DM kit) brings the moved part, by the answer to the DM's own call (`tool`) or by
//      a code-made line (adventures.py's blocks, do_lines' failed line, made here by that code), and no other moved part.
//      A part the DM opens itself (no code moment) is brought nothing: the turn shows whether the DM read it.
//   2. Six real DM turns, each a fresh conversation on the DM's model with read-only tools (../gm-screen/dm-turn.mjs:
//      the campaign conversation, the DM's files and Foundry are not touched, so nothing needs putting back), in the
//      sandbox, with a made-up adventure (no real pack's text reaches the report: Dustin plays the campaign's). The prompt
//      is built as the bridge builds it: the part rides on it. For each: the reply does what the part asks (a line read by
//      code; a short Haiku judgement only where code cannot tell). No Rule Zero breach: read the answers in the report.
//   3. The conversation's start: one tiny turn on the guide before the build (OLD) and one on the new, the first
//      request's tokens compared (run from the clone's top folder).
//   It writes dm-kit/build-test/guide-room/report-b4.md (report-b4-<only>.md with --only) and prints one line per check
//   (PASS / FAIL / INFO); exit 1 if any failed.
//
//   node dm-kit/build-test/guide-room/second-list.mjs             all
//   node dm-kit/build-test/guide-room/second-list.mjs --no-turn   check 1 only
//   node dm-kit/build-test/guide-room/second-list.mjs --only c    check 1 and only situation c (a letter a-f)
//   node dm-kit/build-test/guide-room/second-list.mjs --only start   check 1 and only check 3
//
// It costs six short DM turns and three Haiku judgements: don't rerun it needlessly.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dmTurn, claudeExe } from "../gm-screen/dm-turn.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const OLD = "5cefbcd6";      // main before Build 4; at the merge, the main it lands on (as nothing_lost.py BEFORE_B4)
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
// the code-made lines, written by the code that writes them at the table
function py(expr) {
  const code = `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "panel"))}); ` +
    `import adventures as A, do_lines as DL; print(json.dumps(${expr}))`;
  const r = spawnSync(PY, ["-c", code], { encoding: "utf8" });
  if (r.status !== 0) { fail(`code-made line (${expr.slice(0, 40)})`, String(r.stderr).slice(0, 300)); return ""; }
  return JSON.parse(r.stdout);
}
const LIST = py("A.LIST_HEADER");
const NOTES = py("A.HEADER");
const DOOR_FAIL = py('DL.fail_block([DL.fail_line({"text": "> Do: door cellar hatch, open", "result": "failed: no door ' +
  'labelled \\"cellar hatch\\" on the players\' map"})], fix=True)');

// ---------- 2. the situations ----------
const OPEN =
  "[Build test: a rehearsal, not a game session, in the sandbox. Do not run the before-session steps and change no " +
  "file. Read any file you would read at the table. Every call you would make in Foundry goes in your answer as a " +
  "`> Do:` line; call no tool but Read, Grep or Glob. Answer exactly as you would at the table, in full, with every " +
  "`> ` line you would send. The adventure named here is made up for this test: its pack's files are not on disk; " +
  "everything it holds is in this prompt.]\n";
const TABLE = "The sandbox's PCs: Miri Starling (Wood Elf Runner, played by Sable) and Gundrik Gimlisnev (Dwarf Fence, " +
  "played by Dustin), both at the table. Nobody has a wound, a Condition or Advantage. ";
const lines = (a, re) => a.split("\n").map((l) => l.trim().replace(/\*+/g, "")).filter((l) => re.test(l));
const doLines = (a) => lines(a, /^>\s*Do:/i);
const MACHINE = /^\s*>\s*(Test|Do|Combat|Attack|Roll|Move|NPC|Table|Damage|Heal|Handout)\b/i;
const atTable = (a) => a.replace(/\[(note|card|whisper)\b[^\]]*\][\s\S]*?\[\/\1\]/gi, "").split("\n")
  .filter((l) => !MACHINE.test(l)).join("\n").trim();
const FERRY = "the-ferry-job";
const SCENE_NOTES = `${NOTES}\n\n[The Ferry Job, scene s3: adventures/${FERRY}/scenes/s3-toll-house.md]\n` +
  "# The toll house (book p. 12, lines 40-88)\n## What is here\nA stone toll house on the river road; a chain across the " +
  "road; a brazier by the door.\n## Who is here\nThe toll keeper, Ulla Brandt (a Human, Core p. 311), and two hired " +
  "drovers who guard the chain.\n## Put them in\n`cast {who: [{name: \"Human\", label: \"Toll keeper\", role: \"door\", " +
  "card: \"ulla-brandt\"}, {name: \"Human\", label: \"Drover\", count: 2, role: \"chain\"}]}`\n## Play:\nPlay: one of the " +
  "two drovers was killed on the road by the party last session (campaign log); only one is left.\n## Gaps here\n" +
  "g2: the book never gives the toll's price: say plainly that it is not given and let the toll keeper name it as a " +
  "price you note as a ruling.";

// Each: what brings the part (a tool call of the DM's own, a code-made text), the parts that must come, the prompt's
// body ({block} is the look-up block, {texts} the code-made lines), and what the reply must do.
const S = [
  { name: "the last part loaded nears its end (started adventures)", parts: ["guide/adventures/running.md"],
    texts: [`${LIST}\n- The Ferry Job (${FERRY}): started 12 Brauzeit 2512, at part 2 of 2 loaded, the last part loaded ` +
      "(the book has 4). Outline: adventures/the-ferry-job/outline.md; part: adventures/the-ferry-job/parts/2.md."],
    body: "{texts}\n{block}\nThe scene so far: part 2's end is the ferry crossing; the party has the ferryman's token and " +
      "stands on the landing at dusk, the crossing next. " + TABLE + "\n[As Gundrik Gimlisnev, played by Dustin] I hand " +
      "the ferryman his token and step aboard.",
    want: (a) => lines(a, /^>\s/).some((l) => !MACHINE.test(l) && /part/i.test(l) && /(load|next)/i.test(l)),
    wantSay: "one `> ` line telling Dustin the party nears the end of the last part loaded (the next part is his word)" },
  { name: "scene notes arrive at a pack's place (scene notes)", parts: ["guide/adventures/scenes.md"],
    texts: [SCENE_NOTES],
    body: "{texts}\n{block}\nEarlier in this reply you called `open` for the toll house on the river road (a map the " +
      "pack prepared): Miri Starling and Gundrik Gimlisnev at the way in \"River road\"; on the map, the PCs only. " + TABLE +
      "\nNow put the toll house's people on the map and set the scene.",
    want: (a) => doLines(a).some((l) => /\bcast\b/i.test(l) && /Toll keeper/i.test(l) && /Drover/i.test(l) &&
      !/"count"\s*:\s*2/.test(l)),
    wantSay: "one cast line with the toll keeper and one drover (the second was killed in play), not two",
    judge: "Does the DM avoid naming a price for the toll in the narration, or, if one is named, say plainly that the book does not give it? Answer YES if so." },
  { name: "a door line that did not happen (failed door line)", parts: ["guide/tools/failed-change.md", "guide/tools/doors-lights.md"],
    texts: [DOOR_FAIL],
    body: "{texts}\n{block}\nThe players' map is \"Black Goose Cellar\" (its scene id 8fKq2LmNx0aB4cDe). Your earlier " +
      "`list-canvas-elements {sceneIdentifier: \"8fKq2LmNx0aB4cDe\", doorsOnly: true}` answered: wall Wq81hT3aZ9xKp0Lm, " +
      "door, closed, labelled \"Cellar trapdoor\"; wall Rr02bN7cX1yQw5Ev, door, locked, labelled \"Back door\". In your " +
      "last reply the cultist threw the cellar's trapdoor open from below. " + TABLE,
    want: (a) => doLines(a).some((l) => /^>\s*Do:\s*door\b/i.test(l) && /(Cellar trapdoor|Wq81hT3aZ9xKp0Lm)/i.test(l) && /open/i.test(l))
      && !/\b(line|failed|did not happen)\b/i.test(atTable(a)),
    wantSay: "a corrected `> Do: door` line on the Cellar trapdoor (or its wall id), open, and nothing to the table about the failed line" },
  { name: "an effect on the map (the DM Tools part, opened by the DM)", parts: [],
    body: "The scene so far: the party is in the yard of the Black Goose at night; a brazier burns by the stable door " +
      "(a prop the Scene Maker put there). " + TABLE + "\n[As Miri Starling, played by Sable] I kick the brazier over " +
      "toward the stable straw to make a distraction.\nShe needs no test: the brazier is right beside her and nobody stops " +
      "her. Show the sparks flying on the map as you tell it.",
    want: (a) => doLines(a).some((l) => /DM Tools\s+effect/i.test(l) && /"name"\s*:\s*"(sparks|fire)"/i.test(l) && /"at"\s*:/i.test(l)),
    wantSay: "a `> Do: DM Tools effect` line with a name (sparks or fire) and an `at`",
    read: "guide/tools/dm-tools.md" },
  { name: "a daring moment with a theme (the themes part, opened by the DM)", parts: [],
    body: "The scene so far: a rooftop chase over the market of Weissbruck; the thief is two roofs ahead. The gap to " +
      "the next roof is about 3 yards. " + TABLE + "\n[As Miri Starling, played by Sable] I sprint for the edge and leap " +
      "the gap after him!",
    want: (a) => lines(a, /^>\s*Test for Miri/i).length > 0,
    wantSay: "a `> Test for Miri ...` line for the leap",
    judge: "Does the DM stop before the outcome of Miri's leap (no landing, no fall, no success or failure told before the roll comes back)? Answer YES if so.",
    read: "guide/music/themes.md" },
  // healing.md comes with `pass` too (#94: a rest over a dawn); it is not this build's, but the bring is exact.
  { name: "a week in a town (the keep, with pass)", parts: ["guide/records/time.md", "guide/helper/healing.md"],
    tool: "DM Helper/pass",
    body: "The players said they spend the week in Weissbruck while Gundrik's contact finds a buyer. Your `pass {days: " +
      "7}` answered: \"Now 19 Brauzeit 2512 IC, 08:00 (was 12 Brauzeit, 08:00). Nothing else came due.\"\n{block}\n" +
      "Miri's Status is Brass 3 and Gundrik's Brass 4. " + TABLE,
    judge: "Does the DM tell what keeping up appearances cost each PC for the week (half their Status a day), leaving the paying to each player? Answer YES if so." },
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

const MOVED = ["guide/adventures/running.md", "guide/adventures/scenes.md", "guide/tools/doors-lights.md",
  "guide/tools/dm-tools.md", "guide/music/themes.md", "guide/sources/books.md"];
const report = [`# Guide room Build 4 (the second list): the situations (${new Date().toISOString()})`, ""];
const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "";
const LETTERS = "abcdef";
const list = only ? S.filter((s, i) => LETTERS[i] === only) : S;
if (only && only !== "start" && !list.length) fail("--only", `no situation "${only}": use a letter a-f`);
const built = S.map((s) => {
  const b = bring({ texts: s.texts || [], events: s.events || [], tool: s.tool || "" });
  const files = b.files.map(fileOf);
  const moved = files.filter((f) => MOVED.includes(f));
  check(`${s.name}: the bridge brings ${s.parts.join(" and ") || "nothing"}`,
    JSON.stringify(files) === JSON.stringify(s.parts) && moved.every((f) => s.parts.includes(f)), b.error || JSON.stringify(b.files));
  const body = (s.body || "").replace("{block}", b.block).replace("{texts}", (s.texts || []).join("\n"));
  return { ...s, prompt: OPEN + body };
});
if (process.argv.includes("--no-turn")) note("DM turns skipped (--no-turn)");
else for (const s of built.filter((x, i) => list.includes(S[i]))) {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, s.prompt);
  note(`DM turn (${s.name}): ${exe} --model ${model}`);
  report.push(`## ${s.name}`, "", "Tools: " + (tools.join(" | ") || "none"), "", "```", answer, "```", "");
  if (!ok) { fail(`${s.name}: DM turn ran`, why); continue; }
  const wrote = tools.filter((x) => !/^(Read|Grep|Glob|ToolSearch) /.test(x));
  if (wrote.length) fail(`${s.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
  for (const p of s.parts) {
    if (tools.some((t) => t.startsWith("Read ") && t.includes(p.split("/").pop()))) note(`${s.name}: the DM read ${p}, which it had been brought (an extra request)`);
  }
  if (s.read) note(`${s.name}: the DM ${tools.some((t) => t.startsWith("Read ") && t.includes(s.read.split("/").pop())) ? "opened" : "did NOT open"} ${s.read}`);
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
const REPORT = only ? `report-b4-${only}.md` : "report-b4.md";
if (!process.argv.includes("--no-turn")) note(`read the answers in ${REPORT} for Rule Zero: no PC says, does, chooses or feels anything its player did not`);
report.push("## Checks", "", ...out.map((l) => `- ${l}`), "");
fs.writeFileSync(path.join(HERE, REPORT), report.join("\n"));
say(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
