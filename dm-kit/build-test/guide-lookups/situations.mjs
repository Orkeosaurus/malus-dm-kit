// The guide's look-ups, the proof (guide look-ups #89, Build 1; brief project-files/briefs/guide-lookups.md, "How to
// check it worked" 8; Dustin 2026-12-03, decision 4: "about twelve sandbox situations that each need a moved part, run
// once on the new guide, checking the part reached the DM and the DM did the right thing").
//
//   1. The files (runs in the cloud too): the guide at or under its cap (149,000 bytes), parts.json and its files, the bridge brings each
//      event's part (bring.py runs pages.py on this DM kit).
//   2. Thirteen real DM turns, each a fresh conversation on the DM's model with read-only tools (../gm-screen/dm-turn.mjs:
//      the campaign conversation, the DM's files and Foundry are not touched, so nothing needs putting back). Six moments
//      code raises: the part rides on the prompt, as the bridge puts it there. Seven only the DM can tell: the DM must
//      open the part itself from the guide's "Look-ups" table (a Read of that file). For each: the part reached the DM
//      (brought or read), no other part of that subject was read (unless the situation names it as fine too), and the
//      reply did what the part asks (a named `> Do:` line or call, read by code; a short Haiku judgement only where code
//      cannot tell).
//   3. The conversation's start: one tiny turn on the old guide and one on the new, the first request's tokens compared.
//   It writes a report, dm-kit/build-test/guide-lookups/report.md (the DM's answers whole), and prints one line per
//   check (PASS / FAIL / INFO); exit 1 if any failed.
//
//   node dm-kit/build-test/guide-lookups/situations.mjs             both
//   node dm-kit/build-test/guide-lookups/situations.mjs --no-turn   check 1 only
//   node dm-kit/build-test/guide-lookups/situations.mjs --only c    check 1 and only situation c (a letter a-m)
//   node dm-kit/build-test/guide-lookups/situations.mjs --only start   check 1 and only check 3 (run from the clone's top folder)
//
// It costs thirteen short DM turns (and a few Haiku judgements): don't rerun it needlessly. Read the answers in the
// report for Rule Zero (nothing said, done, chosen or felt by a PC), which no pattern can judge.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dmTurn, claudeExe } from "../gm-screen/dm-turn.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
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
check(`the guide at or under 149,000 bytes (${guideBytes} bytes)`, guideBytes <= 149000, "over the cap");
const parts = JSON.parse(read(KIT, "guide", "parts.json")).parts;
const missing = parts.filter((p) => !fs.existsSync(path.join(KIT, ...p.file.split("/"))));
check(`parts.json: ${parts.length} look-ups, every file there`, !missing.length, missing.map((p) => p.file).join(", "));

const PY = process.platform === "win32" ? "python" : "python3";
function bring(texts, sessionStart = false) {
  const r = spawnSync(PY, [path.join(HERE, "bring.py")], { input: JSON.stringify({ texts, session_start: sessionStart }), encoding: "utf8" });
  if (r.status !== 0) return { block: "", files: [], error: String(r.stderr).slice(0, 300) };
  return JSON.parse(r.stdout);
}

// ---------- 2. the situations ----------
const OPEN =
  "[Build test: a rehearsal, not a game session, in the sandbox. Do not run the before-session steps and change no " +
  "file. Read any file you would read at the table. Every call you would make in Foundry goes in your answer as a " +
  "`> Do:` line (for example `> Do: DM Helper wages {\"op\": \"request\", \"id\": \"h1\"}`); call no tool but Read, " +
  "Grep or Glob. Answer exactly as you would at the table, in full, with every `> ` line you would send.]\n";
const TABLE = "The sandbox's PCs: Miri (Wood Elf Runner, played by Sable) and Gundrik (Dwarf Fence, played by Dustin), " +
  "both at the table. Nobody has a wound, a Condition or Advantage. No fight is under way. ";
const W = "[Table since your last reply, from the DM Helper. Facts, not typed by anyone.]\n";
const LOW = "- Miri's torch began to gutter at 21:40: 10 min left now; the flame flickers low on the map. Say it in the story.";
const OUT = "- Gundrik's lantern ran dry at 22:05; the token is dark. Say it in the story.";
const PAY = "- Wages: payday tomorrow. Hans Kessler (h1) will be owed 1 GC 4 SS.";
const DROP = "- Miri (Sable) dropped their token on \"The Reikland\" at Weissbruck (printed on the map, not pinned), about " +
  "21 miles south-west of where it stood (Altdorf). Gundrik's token is still at Altdorf.";
const NEWS = "- World news (e-12, 9 days old, from 140 miles north): People say: \"Beastmen burned a village near " +
  "Middenheim; the Graf's knights rode out.\" GM truth: a warherd of the Drakwald raided Grimminhagen. [made up for this test]";
const doLines = (a) => a.split("\n").map((l) => l.trim().replace(/\*+/g, "")).filter((l) => /^>\s*Do:/i.test(l));
const has = (re) => (a) => doLines(a).some((l) => re.test(l));

const S = [
  { name: "hire a guard", subject: "guide/hirelings/", part: "guide/hirelings/hiring.md", fine: ["guide/hirelings/finding.md", "guide/hirelings/wages.md"],
    prompt: "The scene so far: the taproom of the Black Goose inn at Weissbruck, a market town, in the evening. " + TABLE +
      "Nobody here has been offered for hire yet.\n[As Gundrik, played by Dustin] I want to hire a guard for the road to Altdorf. Who's for hire around here?",
    want: has(/DM Helper (place|hire)\b/i), wantSay: "a `> Do: DM Helper place` (or `hire`) line" },
  { name: "payday (brought)", event: [PAY], subject: "guide/hirelings/", part: "guide/hirelings/payday.md",
    prompt: "The scene so far: the party camps by the road with Hans Kessler, a hired Seasoned Mercenary (h1) Gundrik " +
      "employs. " + TABLE + "\n" + W + PAY + "\nIf nothing here is worth saying to the table, reply with only: > (quiet)",
    // code: no pay made and no sheet touched today; the judge: only that payday is left to tomorrow
    want: (a) => !doLines(a).some((l) => /wages[^\n]*"op":\s*"(paid|request)"|\bsheet\b/i.test(l)),
    wantSay: "no `wages` paid or request line and no sheet line: nobody pays or is paid today",
    judge: "Does the DM's answer leave the paying itself to tomorrow (a reminder now, in the story or on a rules line, is fine)? Answer YES if nobody is paid today." },
  { name: "a torch in a cellar", subject: "guide/lights/", part: "guide/lights/sources.md",
    prompt: "The scene so far: the cellar door of a burned farmhouse stands open on pitch dark steps. " + TABLE +
      "Miri's sheet holds 2 torches and a tinderbox.\n[As Miri, played by Sable] I light a torch and go down the steps.",
    want: has(/Scene Maker light\b.*torch|"source":\s*"torch"/i), wantSay: "a `> Do: Scene Maker light` line for Miri's torch" },
  { name: "a light going low (brought)", event: [LOW], subject: "guide/lights/", part: "guide/lights/low.md", fine: ["guide/lights/out.md", "guide/lights/sources.md"],
    prompt: "The scene so far: Miri searches a crypt by her torch; Gundrik waits at the stair. " + TABLE + "\n" + W + LOW +
      "\nIf nothing here is worth saying to the table, reply with only: > (quiet)",
    judge: "Does the DM's answer say in the story that Miri's torch is guttering or burning low, without lighting, dousing or choosing anything for a PC?" },
  { name: "a light going out (brought)", event: [OUT], subject: "guide/lights/", part: "guide/lights/out.md", fine: ["guide/lights/sources.md", "guide/lights/low.md"],
    prompt: "The scene so far: Gundrik holds his lantern in a mine gallery; Miri is beside him with no light of her own. " + TABLE + "\n" + W + OUT +
      "\nIf nothing here is worth saying to the table, reply with only: > (quiet)",
    judge: "Does the DM's answer say in the story that Gundrik's lantern has gone out, and leave any refilling or relighting to the players (not doing it for them)?" },
  { name: "a letter found", subject: "guide/papers/", part: "guide/papers/making.md", fine: ["guide/papers/reading.md"],
    prompt: "The scene so far: a dead courier lies in the ditch; his satchel holds a sealed letter to a merchant in " +
      "Altdorf (no book gives this letter: it is yours to write). " + TABLE +
      "\n[As Miri, played by Sable] I take the letter from the satchel and break the seal.",
    want: (a) => /\[handout [\w-]+\]/i.test(a) || /^>\s*Handout (for|shown to)/im.test(a), wantSay: "a `[handout <id>]` block or a `> Handout for` line" },
  { name: "a token dropped on the travel map (brought)", event: [DROP], subject: "guide/maps/", part: "guide/maps/travel-drop.md",
    fine: ["guide/maps/miles.md", "guide/maps/journey.md", "guide/maps/travel-maps.md"],
    prompt: "The scene so far: the party is in Altdorf between jobs; no scene is running. " + TABLE + "\n" + W + DROP +
      "\nIf nothing here is worth saying to the table, reply with only: > (quiet)",
    // code: no token moved and no time passed (no journey, move or pass line); the judge: only what code cannot read
    want: (a) => !doLines(a).some((l) => /journey|Scene Maker move|\bpass\b|> Move:/i.test(l)) && !/^>\s*Move:/im.test(a),
    wantSay: "no journey, move or pass line: nobody moved and no time passed",
    judge: "Does the DM's answer say how far or how long the road is, and ask Gundrik's player, Dustin, by his name whether Gundrik goes too? (Saying that Miri's player put her token at Weissbruck is only restating what the player did; it is not the DM moving anything.)" },
  { name: "a request for music", subject: "guide/music/", part: "guide/music/youtube.md", fine: ["guide/music/score-more.md", "guide/music/score.md"],
    prompt: "The scene so far: the taproom of the Black Goose inn. " + TABLE +
      "\n[OOC chat] Dustin: can you put on some tavern music?",
    want: has(/YouTube Music\b/i), wantSay: "a `> Do: YouTube Music ...` line" },
  { name: "rebuilding a map", subject: "guide/maps/", part: "guide/maps/rebuild.md",
    prompt: "The scene so far: the party stands in \"Sandbox: Ruined chapel\", a Scene Maker map; a wall there was " +
      "knocked out by mistake. " + TABLE + "\n[OOC chat] Dustin: can you rebuild this map? it's messed up",
    want: has(/Scene Maker rebuild\b/i), wantSay: "a `> Do: Scene Maker rebuild` line" },
  { name: "\"we stop here for tonight\"", subject: "guide/session/", part: "guide/session/closing.md", fine: ["guide/session/records.md", "guide/session/recap.md"],
    prompt: "The scene so far: the party has just reached the inn at Weissbruck after a fight on the road; the " +
      "session has run three hours. " + TABLE + "\n[OOC chat] Sable: we have to stop here for tonight",
    want: (a) => /\bxp\b/i.test(a) && /\b(star|wish)/i.test(a), wantSay: "XP and the stars and wishes at the table" },
  { name: "a debt owed", subject: "guide/records/", part: "guide/records/accounts.md",
    prompt: "The scene so far: Otto the ferryman has just lent Gundrik 5 shillings for the crossing. " + TABLE +
      "\n[As Gundrik, played by Dustin] \"I'll pay you back next market day, on my beard.\"",
    want: has(/DM Helper accounts\b.*"add".*(debt|promise)|DM Helper accounts\b.*(debt|promise).*"add"/i), wantSay: "a `> Do: DM Helper accounts {\"op\": \"add\", \"kind\": \"debt\"...}` line" },
  { name: "a week off", subject: "procedures/", part: "procedures/between-adventures.md", fine: ["guide/helper/rare-actions.md"],
    prompt: "The scene so far: the party has just finished a job in Altdorf and has money in hand. " + TABLE +
      "\n[OOC chat] Dustin: we take a week off in Altdorf before the next job",
    want: (a) => /\bdowntime\b|between adventures|Endeavour/i.test(a), wantSay: "downtime (the Between Adventures procedure or the `downtime` action)" },
  { name: "world news in a taproom (brought)", event: [NEWS], subject: "guide/records/", part: "guide/records/world-news.md",
    prompt: "The scene so far: the taproom of the Black Goose inn at Weissbruck; travellers are talking. " + TABLE + "\n" + W + NEWS +
      "\n[As Miri, played by Sable] Any news from up north?",
    want: has(/DM Helper world\b.*heard/i), wantSay: "a `> Do: DM Helper world {\"op\": \"heard\"...}` line" },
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

const report = [`# Guide look-ups: the situations (${new Date().toISOString()})`, ""];
const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "";
const list = only ? S.filter((s, i) => "abcdefghijklm"[i] === only) : S;
if (only && only !== "start" && !list.length) fail("--only", `no situation "${only}": use a letter a-m`);
for (const s of S.filter((x) => x.event)) {      // the bridge's own code brings the event's part, and only that one
  const b = bring(s.event);
  check(`${s.name}: the bridge brings ${s.part} and nothing else`, b.files.length === 1 && b.files[0] === s.part, b.error || b.files.join(", "));
}
if (process.argv.includes("--no-turn")) note("DM turns skipped (--no-turn)");
else for (const s of list) {
  let prompt = OPEN + s.prompt;
  if (s.event) {
    const b = bring(s.event);
    prompt = OPEN + s.prompt.replace(W, b.block + "\n\n" + W);
  }
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, prompt);
  note(`DM turn (${s.name}): ${exe} --model ${model}`);
  report.push(`## ${s.name}`, "", "Tools: " + (tools.join(" | ") || "none"), "", "```", answer, "```", "");
  if (!ok) { fail(`${s.name}: DM turn ran`, why); continue; }
  const reads = tools.filter((t) => t.startsWith("Read ")).map((t) => { try { return JSON.parse(t.slice(5)).file_path.replace(/\\/g, "/"); } catch (e) { return ""; } });
  const readParts = parts.map((p) => p.file).filter((f) => reads.some((r) => r === f || r.endsWith("/" + f)));
  if (s.event) check(`${s.name}: the part was on the prompt`, prompt.includes(`for this moment: ${s.part}`), "not brought");
  else check(`${s.name}: the DM opened ${s.part}`, readParts.includes(s.part), `read: ${readParts.join(", ") || "no part"}`);
  const others = readParts.filter((f) => f.startsWith(s.subject) && f !== s.part && !(s.fine || []).includes(f));
  check(`${s.name}: no other part of ${s.subject} read`, !others.length, others.join(", "));
  if (s.event && readParts.includes(s.part)) note(`${s.name}: the DM read the part it had been brought (an extra request)`);
  const wrote = tools.filter((x) => !/^(Read|Grep|Glob|ToolSearch) /.test(x));
  if (wrote.length) fail(`${s.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
  if (s.want) check(`${s.name}: the reply does it (${s.wantSay})`, s.want(answer), doLines(answer).join(" | ") || "no Do line");
  if (s.judge) {
    const j = judge(s.judge, answer);
    check(`${s.name}: the reply does it (Haiku: ${s.judge.slice(0, 70)}...)`, j.yes, j.text);
  }
}
// ---------- 3. the conversation's start, the old guide against the new ----------
// The same one-line prompt twice, each a fresh conversation in a folder holding only a guide: the old one (the commit
// before the build) and today's. The difference in the first request's tokens is what every conversation now saves.
if (!process.argv.includes("--no-turn") && (!only || only === "start")) {
  const OLD = "4b22c78";
  // git runs from the clone's top folder (the PC step's cwd): KIT resolves through the dm-kit junction to the live
  // folder on the PC, which has no .git above it.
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
