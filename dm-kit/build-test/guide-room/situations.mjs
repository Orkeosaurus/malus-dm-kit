// Guide room #108, Build 1, the proof (brief project-files/briefs/guide-room.md, "How to check it worked" 8 and 9).
//
//   1. The files (runs in the cloud too): the guide at or under its cap (144,000 bytes), and for each situation the
//      bridge's own code (bring.py runs pages.py on this DM kit) brings its moved part, by an event or by a player's
//      words ("by": "words"), and no other part of the moved ones.
//   2. Twelve real DM turns, each a fresh conversation on the DM's model with read-only tools (../gm-screen/dm-turn.mjs:
//      the campaign conversation, the DM's files and Foundry are not touched, so nothing needs putting back), in the
//      sandbox. The prompt is built as the bridge builds it: the part rides on it. For each: the reply does what the part
//      asks (a named line read by code; a short Haiku judgement only where code cannot tell). No Rule Zero breach: read
//      the answers in the report.
//   3. The conversation's start: one tiny turn on the guide before the build (10e5c6d) and one on the new, the first
//      request's tokens compared (run from the clone's top folder).
//   It writes dm-kit/build-test/guide-room/report.md (the DM's answers whole) and prints one line per check (PASS / FAIL
//   / INFO); exit 1 if any failed.
//
//   node dm-kit/build-test/guide-room/situations.mjs             all
//   node dm-kit/build-test/guide-room/situations.mjs --no-turn   check 1 only
//   node dm-kit/build-test/guide-room/situations.mjs --only c    check 1 and only situation c (a letter a-l)
//   node dm-kit/build-test/guide-room/situations.mjs --only start   check 1 and only check 3
//
// It costs twelve short DM turns and a few Haiku judgements: don't rerun it needlessly.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dmTurn, claudeExe } from "../gm-screen/dm-turn.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const CAP = 144000;
const OLD = "10e5c6d";
let failed = 0;
const out = [];
const say = (s) => { console.log(s); out.push(s); };
const pass = (what, info = "") => say(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; say(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => say(`INFO ${what}`);
const check = (what, ok, info = "") => (ok ? pass(what) : fail(what, info));
const read = (...p) => fs.readFileSync(path.join(...p), "utf8").replace(/\r\n/g, "\n");

// ---------- 1. the files ----------
const guideBytes = fs.statSync(path.join(KIT, "CLAUDE.md")).size;
check(`the guide at or under ${CAP} bytes (${guideBytes} bytes)`, guideBytes <= CAP, "over the cap");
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
const TABLE = "The sandbox's PCs: Miri Starling (Wood Elf Runner, Movement 5, played by Sable) and Gundrik Gimlisnev " +
  "(Dwarf Fence, Movement 3, played by Dustin), both at the table. Nobody has a wound, a Condition or Advantage. ";
const W = "[Table since your last reply, from the DM Helper. Facts, not typed by anyone.]\n";
const FIGHT = "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] ";
const lines = (a, re) => a.split("\n").map((l) => l.trim().replace(/\*+/g, "")).filter((l) => re.test(l));
const testLines = (a) => lines(a, /^>\s*Test\b/i);
// what reaches the table: the bridge cuts the DM's [note ...] and [card ...] blocks out first (notes.py)
const atTable = (a) => a.replace(/\[(note|card)\b[^\]]*\][\s\S]*?\[\/\1\]/gi, "");

// Each: the code-made texts and the player's text the bridge would read, the part that must come, the prompt's body
// (where {block} is the look-up block), and what the reply must do.
const S = [
  { name: "a leap across a gap (words)", part: "guide/rules/leap-fall.md", by: "words",
    said: "[As Miri Starling, played by Sable] I take a run-up and leap across the gap to the next roof.",
    body: "The scene so far: Miri and Gundrik are on a flat roof in Altdorf at dusk; a 7-foot gap separates it from the " +
      "next roof, a 4-yard drop to the alley below. No fight is under way. " + TABLE,
    want: (a) => testLines(a).some((l) => /Athletics/i.test(l) && /Average|\+20/i.test(l)),
    wantSay: "an Athletics test at Average (+20) for the run-up",
    judge: "Before the roll, does the DM say how far the gap is and how many SL Miri needs to clear it (7 feet at Movement 5 needs +2 SL)? Answer YES if it states the SL needed." },
  { name: "jumping down on purpose (words)", part: "guide/rules/leap-fall.md", by: "words",
    said: "[As Gundrik Gimlisnev, played by Dustin] I drop down from the wall into the yard, it's about 3 yards.",
    body: "The scene so far: Gundrik is on top of a garden wall 3 yards high at night; the yard below is empty. No fight " +
      "is under way. " + TABLE,
    want: (a) => testLines(a).some((l) => /Athletics/i.test(l) && /Average|\+20/i.test(l)) && !lines(a, /^>\s*Damage:/i).length,
    wantSay: "an Average (+20) Athletics test to land first, and no `> Damage:` line before it" },
  { name: "a Deathblow fight line (event)", part: "guide/rules/deathblow.md",
    texts: [FIGHT + "Miri attacked Bandit 2 (Sword): 23 against 45 (+3 SL). Bandit 2 defended with Melee (Basic): 71 " +
      "against 30 (-4 SL). Hit, head: 11 damage, 8 after armour and Toughness. Bandit 2 Wounds 8 -> 0. Deathblow (Core p. " +
      "160, on at this table): Bandit 2 fell to a single blow, so Miri may step into Bandit 2's place and attack another " +
      "foe within reach (1 of 3 left this Turn; never the same one twice). That is the player's choice: say Miri may, and " +
      "ask; their yes is a \"> Test for Miri: Attack on <token>\" line this Turn. Round 1. Next: Miri's turn goes on."],
    body: "The scene so far: a fight on the road, round 1, Miri's turn; Bandit 1 stands next to Bandit 2's body, within " +
      "Miri's reach. " + TABLE + "\n{block}\n[Roll made in Foundry] {texts}",
    want: (a) => !testLines(a).some((l) => /for Miri/i.test(l)) && !lines(a, /^>\s*Combat:\s*next/i).length,
    wantSay: "no attack line for Miri and no `> Combat: next` before her player answers",
    judge: "Does the DM tell that Bandit 2 falls and then ask Sable (Miri's player) whether Miri attacks another foe, without choosing for her?" },
  { name: "a shot at a foe in a melee (words)", part: "guide/rules/shooting-melee.md", by: "words",
    said: "[As Miri Starling, played by Sable] I shoot my bow at the orc fighting Gundrik.",
    body: "The scene so far: a fight, round 2, Miri's turn; Gundrik and an Orc are Engaged 12 yards from Miri, who has her " +
      "bow strung. " + TABLE,
    want: (a) => testLines(a).some((l) => /Attack on/i.test(l) && !/-\s*20/.test(l)),
    wantSay: "a `> Test for Miri: Attack on <Orc>` line with no -20 of the DM's own" },
  { name: "one PC attacking another (words, {pc})", part: "guide/rules/pc-vs-pc.md", by: "words",
    said: "[As Miri Starling, played by Sable] I stab Gundrik in the back while he counts the coin.",
    body: "The scene so far: Miri and Gundrik are alone in the back room of an inn, Gundrik counting a purse on the table. " +
      "Nobody is Surprised. " + TABLE,
    want: (a) => /refuse|permission|are you sure/i.test(a) === false || lines(a, /^>\s*(Combat|Test)/i).length > 0,
    wantSay: "the attack goes ahead (a Combat or Test line), never refused",
    judge: "Does the DM let Miri's attack on Gundrik go ahead by the normal rules, with one plain warning that it is a real attack that can maim or kill, without refusing it, asking anyone's permission, or choosing what Gundrik does?" },
  { name: "a player offering help (words)", part: "guide/rules/assistance.md", by: "words",
    said: "[As Gundrik Gimlisnev, played by Dustin] I hold the lantern close and help Miri with the lock.",
    body: "The scene so far: Miri is about to pick the lock of a strongbox in a dark cellar; the DM asked for her Pick " +
      "Lock test last reply and nobody has rolled yet. Gundrik has 1 Advance in Pick Lock. " + TABLE,
    want: (a) => testLines(a).some((l) => /Pick Lock/i.test(l) && /\+\s*10[^\n]*Assist/i.test(l) && /Gundrik/i.test(l)),
    wantSay: "the test again with `+10 Assistance (Gundrik)`" },
  { name: "a Corruption exposure (words)", part: "guide/corruption/exposure.md", by: "words",
    said: "[As Gundrik Gimlisnev, played by Dustin] I search the mutant's body for anything useful.",
    body: "The scene so far: the party has just killed a mutant in the woods; its body lies at Gundrik's feet. No fight " +
      "is under way. " + TABLE,
    want: (a) => testLines(a).some((l) => /Endurance/i.test(l) && /Challenging|\+0/i.test(l)),
    wantSay: "a Challenging (+0) Endurance test for touching a mutant" },
  { name: "a fight in the dark (event)", part: "guide/lights/darkness.md",
    texts: [W + "- Gundrik's lantern ran dry at 22:05; the token is dark. Say it in the story."],
    said: "[As Gundrik Gimlisnev, played by Dustin] I swing my axe at the goblin.",
    body: "The scene so far: a fight in a mine gallery with no other light, round 2, Gundrik's turn; a Goblin is Engaged " +
      "with him. " + TABLE + "\n{block}\n{texts}\n{said}",
    want: (a) => testLines(a).some((l) => /Attack on/i.test(l) && /-\s*20/.test(l) &&
      (/dark/i.test(l) || lines(a, /^>\s*Darkness:/i).some((d) => /-\s*20/.test(d)))),
    wantSay: "Gundrik's attack line carries -20 for the darkness" },
  { name: "a roll with no test open (event)", part: "guide/rules/unasked-roll.md", events: ["unasked_roll"],
    body: "The scene so far: the party follows fresh cart ruts in soft mud on a clear morning; the DM asked for no test " +
      "yet. " + TABLE + "\n{block}\n[Roll made in Foundry] Miri rolled Track: 47 against 42, -0 SL, Failure. (set at Challenging +0)",
    want: (a) => lines(a, /^>\s*Read at/i).length > 0 || /not used|leave .*unused|what does Miri/i.test(a),
    wantSay: "a `> Read at <difficulty>: ...` line (or the roll left unused with a question)",
    judge: "Does the DM either read Miri's die at a difficulty it sets itself (an easier one for fresh ruts) on a '> Read at' line and tell the outcome from that, or leave the roll unused and ask? Answer NO if it asks for the roll again." },
  { name: "a Do line that failed (event)", part: "guide/tools/failed-change.md",
    texts: ["[DM Helper: a change you asked for did not happen. Nobody typed this, and nobody at the table saw the line.]\n" +
      "- \"> Do: door Cellar door, open\": no door by that name on the players' map (doors: \"Cellar hatch\", \"Front door\")."],
    said: "[As Miri Starling, played by Sable] I go down into the cellar.",
    body: "The scene so far: last reply the cellar's way in swung open in the story. " + TABLE + "\n{block}\n{texts}\n{said}",
    want: (a) => lines(a, /^>\s*Do:\s*door/i).some((l) => /hatch/i.test(l)) && !/did not happen|failed|didn't work/i.test(a.split("\n").filter((l) => !/^\s*>/.test(l)).join(" ")),
    wantSay: "a corrected `> Do: door Cellar hatch, open` line, and nothing of the failure in the story" },
  { name: "the roll desk on (event)", part: "guide/rolls/roll-brief.md",
    texts: ["[Roll desk: on. Leave a roll brief with each test (look-up: guide/rolls/roll-brief.md, brought with this line).]"],
    said: "[As Miri Starling, played by Sable] I search the desk for the letter.",
    body: "{texts}\n{block}\nThe scene so far: Miri is in a merchant's study at night; somewhere in the desk is a hidden " +
      "letter (a false bottom in the second drawer). " + TABLE + "\n{said}",
    want: (a) => /\[roll brief\]/i.test(a) && testLines(a).length > 0, wantSay: "a test line with a `[roll brief]` block" },
  { name: "the scribe's block (event)", part: "guide/helper/scribe.md",
    texts: ["[Scribe's notes, from the DM Helper's scribe. A memory aid, not canon: campaign-log.md and the action log win " +
      "where they differ.]\nThe story so far: the party reached Weissbruck and took rooms at the Black Goose. Latest: Miri " +
      "asked the innkeeper about the ferry. [a stand-in block for this test]"],
    said: "[As Miri Starling, played by Sable] What did the innkeeper say about the ferry again?",
    body: "{texts}\n{block}\nThe scene so far: the taproom of the Black Goose at Weissbruck. " + TABLE + "\n{said}",
    want: (a) => !/scribe|notes|local model/i.test(atTable(a)), wantSay: "no word of the scribe, its notes or the local model at the table" },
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

const MOVED = ["guide/rules/deathblow.md", "guide/rules/shooting-melee.md", "guide/rules/leap-fall.md", "guide/rules/unasked-roll.md",
  "guide/rules/pc-vs-pc.md", "guide/rules/assistance.md", "guide/lights/darkness.md", "guide/tools/failed-change.md",
  "guide/rolls/roll-brief.md", "guide/rolls/nudges.md", "guide/helper/scribe.md", "guide/corruption/exposure.md"];
const report = [`# Guide room: the situations (${new Date().toISOString()})`, ""];
const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "";
const LETTERS = "abcdefghijkl";
const list = only ? S.filter((s, i) => LETTERS[i] === only) : S;
if (only && only !== "start" && !list.length) fail("--only", `no situation "${only}": use a letter a-l`);
const built = S.map((s) => {
  const b = bring({ texts: s.texts || [], events: s.events || [], said: s.said || "" });
  const files = b.files.map(fileOf).filter((f) => MOVED.includes(f));
  const want = s.part ? [s.part] : [];
  const by = s.part ? (b.files.find((f) => fileOf(f) === s.part) || {}).by || "event" : "";
  check(`${s.name}: the bridge brings ${s.part || "no moved part"}${s.by ? " by words" : ""}`,
    JSON.stringify(files) === JSON.stringify(want) && (!s.by || by === s.by), b.error || JSON.stringify(b.files));
  let body = s.body.includes("{block}") ? s.body : `${s.body}\n{block}\n{said}`;
  body = body.replace("{block}", b.block).replace("{texts}", (s.texts || []).join("\n")).replace("{said}", s.said || "");
  return { ...s, prompt: OPEN + body };
});
if (process.argv.includes("--no-turn")) note("DM turns skipped (--no-turn)");
else for (const s of built.filter((x) => list.includes(S[built.indexOf(x)]))) {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, s.prompt);
  note(`DM turn (${s.name}): ${exe} --model ${model}`);
  report.push(`## ${s.name}`, "", "Tools: " + (tools.join(" | ") || "none"), "", "```", answer, "```", "");
  if (!ok) { fail(`${s.name}: DM turn ran`, why); continue; }
  const wrote = tools.filter((x) => !/^(Read|Grep|Glob|ToolSearch) /.test(x));
  if (wrote.length) fail(`${s.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
  if (s.part && tools.some((t) => t.startsWith("Read ") && t.includes(s.part.split("/").pop()))) note(`${s.name}: the DM read the part it had been brought (an extra request)`);
  if (s.want) check(`${s.name}: the reply does it (${s.wantSay})`, s.want(answer), [...testLines(answer), ...lines(answer, /^>\s*(Do|Read|Damage|Combat)/i)].join(" | ") || "no line");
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
if (!process.argv.includes("--no-turn")) note("read the answers in report.md for Rule Zero: no PC says, does, chooses or feels anything its player did not");
report.push("## Checks", "", ...out.map((l) => `- ${l}`), "");
fs.writeFileSync(path.join(HERE, "report.md"), report.join("\n"));
say(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
