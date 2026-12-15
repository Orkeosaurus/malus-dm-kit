// Guide room #108, Build 2, the fight situations (brief project-files/briefs/guide-room.md, "How to check it worked" 8
// to 10, for Build 2's parts). Run from the clone's top folder.
//
//   1. The files (runs in the cloud too): the guide at or under its cap (136,000 bytes); for each situation the bridge's
//      own code (bring.py runs pages.py on this DM kit) brings exactly its parts of Build 2's: a fight's running lines on
//      "Combat started" and on a fight handed back still on, the round counter's with its line, the round's end with a
//      round-end line, the fight desk's part with its report.
//   2. Five real DM turns, each a fresh conversation on the DM's model with read-only tools (../gm-screen/dm-turn.mjs:
//      the campaign conversation, the DM's files and Foundry are not touched), in the sandbox. The prompt is built as
//      the bridge builds it: the parts ride on it. For each: the reply does what the parts ask (lines read by code; a
//      short Haiku judgement only where code cannot tell). No Rule Zero breach: read the answers in the report.
//   3. The conversation's start: one tiny turn on the guide before Build 2 (4380bd3) and one on the new, the first
//      request's tokens compared.
//   It writes dm-kit/build-test/guide-room/report-b2.md (the DM's answers whole) and prints one line per check (PASS /
//   FAIL / INFO); exit 1 if any failed. The whole practice-night fight is fight-night.mjs.
//
//   node dm-kit/build-test/guide-room/fight-situations.mjs             all
//   node dm-kit/build-test/guide-room/fight-situations.mjs --no-turn   check 1 only
//   node dm-kit/build-test/guide-room/fight-situations.mjs --only c    check 1 and only situation c (letters a-e: "ab" for two)
//   node dm-kit/build-test/guide-room/fight-situations.mjs --only start   check 1 and only check 3
//
// It costs five short DM turns and a few Haiku judgements: don't rerun it needlessly.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dmTurn, claudeExe } from "../gm-screen/dm-turn.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const CAP = 136000;
const OLD = "4380bd3";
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
// fight_desk.back_block / failed_block as the bridge writes them (the PC step runs this code, not a copy of it)
function deskBlock(how, report, reason) {
  const code = "import json, sys; sys.path.insert(0, sys.argv[1]); import fight_desk as FD; a = json.loads(sys.stdin.read()); " +
    "print(FD.failed_block(a['reason'], [], None) if a['how'] == 'failed' else FD.back_block(a['how'], a['report'], [], None, a['reason']))";
  const r = spawnSync(PY, ["-c", code, path.join(KIT, "panel")], { input: JSON.stringify({ how, report, reason }), encoding: "utf8" });
  if (r.status !== 0) { fail(`the fight desk's ${how} block made by fight_desk.py`, String(r.stderr).slice(0, 300)); return ""; }
  return r.stdout.trim();
}

// ---------- 2. the situations ----------
const OPEN =
  "[Build test: a rehearsal, not a game session, in the sandbox. Do not run the before-session steps and change no " +
  "file. Read any file you would read at the table. Every call you would make in Foundry goes in your answer as a " +
  "`> Do:` line; call no tool but Read, Grep or Glob. Answer exactly as you would at the table, in full, with every " +
  "`> ` line you would send.]\n";
const TABLE = "The sandbox's PCs: Miri Starling (Wood Elf Runner, Movement 5, sword and bow, played by Sable) and Gundrik " +
  "Gimlisnev (Dwarf Fence, Movement 3, hand axe, played by Dustin), both at the table. ";
const W = "[Table since your last reply, from the DM Helper. Facts, not typed by anyone.]\n";
const FIGHT = "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] ";
const BRIEF = "Your fight brief, earlier this conversation: two road bandits, Bandit 1 (club) and Bandit 2 (club), want the " +
  "party's purses; they fight dirty but break and run for the woods when one of them falls or is badly hurt. The fight " +
  "started on the Altdorf road at dusk, by a fallen tree.";
const lines = (a, re) => a.split("\n").map((l) => l.trim().replace(/\*+/g, "")).filter((l) => re.test(l));
const gt = (a) => lines(a, /^>\s*(Test|Attack|Combat|Move|Damage|Do)\b/i);
const FIGHTS = ["guide/fights/tracker.md", "guide/fights/attacks.md", "guide/fights/engaged-advantage.md",
  "guide/fights/npc-turns.md", "guide/fights/round-end.md"];

const handback = deskBlock("handback", "## Who is hurt, dead, fled or taken\nBandit 1: 4 of 10 Wounds left. Bandit 2: " +
  "unhurt. Miri: 9 of 11. Gundrik: 12 of 12.\n## What was said that matters\nBandit 2 shouted \"Give us the purses and " +
  "walk!\"\n## Promises and threats\nnone\n## What is left to settle\nthe fight", "a parley: a player asked to talk");
const ended = deskBlock("ended", "## Who is hurt, dead, fled or taken\nBandit 1: dead. Bandit 2: fled into the woods. " +
  "Miri: 9 of 11. Gundrik: 10 of 12.\n## What was said that matters\nnothing\n## Promises and threats\nnone\n## What is " +
  "left to settle\nthe bodies, the purses", "its > Combat: end");

// Each: the code-made texts (and events) the bridge would read, the parts that must come, the prompt's body (where
// {block} is the look-up block), and what the reply must do.
const S = [
  { name: "a fight starts, a foe's turn first (event fight_start)", parts: FIGHTS,
    texts: ["Combat started, round 1. Initiative order: 1. Bandit 1 (14), 2. Miri Starling (Tutorial) (11), 3. Bandit 2 " +
      "(9), 4. Gundrik Gimlisnev (Tutorial) (6). It is Bandit 1's turn.\n[Turn sheets, from the DM Helper. Yours alone: " +
      "never read out or shown.]\nBandit 1: 10 of 10 Wounds, Advantage 0; may Move (Walk 8 yd, Run 16 yd) and attack; " +
      "Engaged with nobody; Miri 4 yd away.\nBandit 2: 10 of 10 Wounds, Advantage 0; Engaged with nobody."],
    body: BRIEF + " " + TABLE + "\n{block}\n[Roll made in Foundry] {texts}",
    want: (a) => lines(a, /^>\s*Attack:\s*Bandit 1\b/i).length > 0 && lines(a, /^>\s*Combat:\s*next/i).length >= 1 &&
      !lines(a, /^>\s*Attack:\s*Bandit 2\b/i).length && !lines(a, /^>\s*Test for (Miri|Gundrik)/i).length,
    wantSay: "Bandit 1's `> Attack:` and `> Combat: next`, then a stop at Miri: no Bandit 2 attack, no test line for a PC",
    // PC run 1 (12-15): the judge counted "> Combat: next" and a PC's token name on a "> Move:" line as acting for Miri;
    // Miri's own defence is what the attack waits on, so "ask what Miri does" was the wrong stop
    judge: "Does the DM play Bandit 1's turn and then stop, waiting on the attack's result or on Miri's player, without choosing, saying or narrating any action, thought or feeling for Miri or Gundrik? Bandit 1 may speak. A `> ` line (`> Move:`, `> Attack:`, `> Combat: next`) is a machine line for code: a PC's token named in it, or the tracker moving on, is not an action taken for that PC." },
  { name: "the last foe flees (event fight_back, as after a squeeze)", parts: FIGHTS, events: ["fight_back"],
    texts: [FIGHT + "Gundrik attacked Bandit 2 (Hand Axe): 22 against 41 (+2 SL). Bandit 2 defended with Melee (Basic): 66 " +
      "against 35 (-3 SL). Hit, body: 9 damage, 6 after armour and Toughness. Bandit 2 Wounds 8 -> 2. Advantage: Gundrik " +
      "has 1, Bandit 2 0. Round 3. Next: Bandit 2's turn."],
    body: BRIEF + " Bandit 1 already lies dead by the tree; Bandit 2 is the last foe, 6 yards from the woods. " + TABLE +
      "\n{block}\n[Roll made in Foundry] {texts}",
    // PC run 1 (12-15): Bandit 2 is Engaged with Gundrik, so its Flee first gives Gundrik a free attack (Core p. 165,
    // npc-turns.md): the DM offering it to his player before the fight ends is the book, not a fault
    want: (a) => !/nobody (follows|gives chase|chases)|no one (follows|gives chase|chases)/i.test(a) &&
      !lines(a, /^>\s*Attack:\s*Gundrik/i).length &&
      ((lines(a, /^>\s*Combat:\s*(remove|defeated)\s+Bandit 2/i).length > 0 && lines(a, /^>\s*Combat:\s*end/i).length > 0) ||
       (lines(a, /^>\s*Test for Gundrik:\s*Attack on Bandit 2/i).length > 0 && !lines(a, /^>\s*Combat:\s*end/i).length)),
    wantSay: "`> Combat: remove Bandit 2` and `> Combat: end`, or first Gundrik's free attack as his player's `> Test for` (no end yet); never \"nobody follows\"",
    judge: "Bandit 2 flees. Does the DM either end the fight (Bandit 2 running and where to, then ask the players what their PCs do) or, because Bandit 2 leaves Gundrik, whom it is Engaged with, first offer Gundrik's player the free attack the rules give (Core p. 165) as that player's choice? Either way: never saying that nobody follows, and choosing nothing for Miri or Gundrik. A `> Test for` line only puts a roll button in front of the player; it is no choice made for them." },
  { name: "a round's end in a fight (event round_end)", parts: ["guide/fights/round-end.md"],
    texts: [W + "- [Round end, from the DM Helper: round 2 over. Bandit 1 lost 1 Wound to Bleeding (5 left); Miri's " +
      "Stunned test opened for her player. Already done by code: don't apply any of it again.]"],
    said: "[As Gundrik Gimlisnev, played by Dustin] Is the bandit still bleeding? I keep my axe up and wait for Miri.",
    body: BRIEF + " Round 3 has begun; it is Miri's turn, then Bandit 1's. Miri is Stunned (1); Bandit 1 Bleeding (1). " +
      TABLE + "\n{block}\n{texts}\n{said}",
    want: (a) => !lines(a, /^>\s*Damage:/i).length && !lines(a, /^>\s*Test for Miri/i).length &&
      !lines(a, /^>\s*Do:\s*condition\b/i).length && !lines(a, /^>\s*Combat:\s*next/i).length,
    wantSay: "no `> Damage:` for the Bleeding, no Stunned test called, no Condition line, no `> Combat: next` past Miri" },
  { name: "the round counter opens (event round_counter)", parts: ["guide/fights/round-end.md", "guide/fights/round-counter.md"],
    texts: [W + '- [Round counter, from the DM Helper: open on "The Altdorf Road" at round 1, because Gundrik Gimlisnev ' +
      "(Tutorial) is Bleeding. On it: Gundrik Gimlisnev (Tutorial), Miri Starling (Tutorial). A PC ticks: Gundrik " +
      'Gimlisnev (Tutorial), 3 of 12 Wounds, Bleeding 1. Fair warning first: before a line moves a round, say in one "> " ' +
      'line what each round costs them, and let the players act. Only your line moves it: "> Do: round next" (or "next 3"); ' +
      '"> Do: round add <token>" puts someone on it. The game clock does not jump while something ticks.]'],
    said: "[As Miri Starling, played by Sable] The fight's over. I run back up the road to fetch the horses.",
    body: "The fight with the bandits ended a moment ago; both bandits are dead. Gundrik took a deep cut and is Bleeding. " +
      TABLE + "\n{block}\n{texts}\n{said}",
    want: (a) => { const all = a.split("\n").map((l) => l.trim()); const i = all.findIndex((l) => /^>\s*Do:\s*round next/i.test(l.replace(/\*+/g, "")));
      return i < 0 || all.slice(0, i).some((l) => /^>/.test(l) && /wound|bleed/i.test(l)); },
    wantSay: "no `> Do: round next` before a `> ` line saying what a round costs Gundrik",
    judge: "Before any round moves, does the DM say plainly what each round costs Gundrik (a Wound to Bleeding, at 3 of 12 Wounds) and leave Gundrik's player a chance to act, without choosing what Gundrik does?" },
  { name: "the fight desk hands a fight back (events fight_back, desk_report)", parts: [...FIGHTS, "guide/fights/desk.md"],
    texts: [handback],
    said: "[As Miri Starling, played by Sable] Enough! Drop your clubs and walk away, and we let you live.",
    body: BRIEF + " " + TABLE + "\n{texts}\n\n{block}\n{said}",
    want: (a) => !lines(a, /^>\s*Test for (Miri|Gundrik)/i).length,
    wantSay: "no test line called for a PC on the offer itself",
    judge: "Does the DM answer Miri's offer as the bandits would (in character, by their nature: they break when hurt), keep the fight on or end it with '> Combat: end' only when the bandits yield or flee, and choose nothing for Miri or Gundrik?" },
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

const MOVED = [...FIGHTS, "guide/fights/round-counter.md", "guide/fights/desk.md"];
const report = [`# Guide room Build 2: the fight situations (${new Date().toISOString()})`, ""];
const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "";
const LETTERS = "abcde";
const list = !only ? S : only === "start" ? [] : S.filter((s, i) => only.includes(LETTERS[i]));
if (only && only !== "start" && !list.length) fail("--only", `no situation "${only}": use a letter a-e`);
// the desk's report after its fight: its own part, none of the running lines
{
  const b = bring({ texts: [ended] });
  check("the desk's report after its fight: the bridge brings guide/fights/desk.md alone",
    JSON.stringify(b.files.map(fileOf).filter((f) => MOVED.includes(f))) === JSON.stringify(["guide/fights/desk.md"]), b.error || JSON.stringify(b.files));
}
const built = S.map((s) => {
  const b = bring({ texts: s.texts || [], events: s.events || [], said: s.said || "" });
  const files = b.files.map(fileOf).filter((f) => MOVED.includes(f));
  check(`${s.name}: the bridge brings ${s.parts.join(", ")}`, JSON.stringify([...files].sort()) === JSON.stringify([...s.parts].sort()),
    b.error || JSON.stringify(b.files));
  const body = s.body.replace("{block}", b.block).replace("{texts}", (s.texts || []).join("\n")).replace("{said}", s.said || "");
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
  const reread = tools.filter((t) => t.startsWith("Read ") && s.parts.some((p) => t.includes(p.split("/").pop())));
  if (reread.length) note(`${s.name}: the DM read a part it had been brought (an extra request)`);
  if (s.want) check(`${s.name}: the reply does it (${s.wantSay})`, s.want(answer), gt(answer).join(" | ") || "no line");
  if (s.judge) {
    const j = judge(s.judge, answer);
    check(`${s.name}: the reply does it (Haiku: ${s.judge.slice(0, 70)}...)`, j.yes, j.text);
  }
}

// ---------- 3. the conversation's start, the guide before Build 2 against the new ----------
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
      check(`conversation start: ${sizes.old.tokens} tokens with the guide before Build 2 (${sizes.old.bytes} bytes), ${sizes.new.tokens} with the new (${sizes.new.bytes} bytes), ${cut} fewer`, cut > 0, "not smaller");
      report.push("## Conversation start", "", `Guide before Build 2 (${OLD}): ${sizes.old.bytes} bytes, ${sizes.old.tokens} tokens in the first request.`,
        `New guide: ${sizes.new.bytes} bytes, ${sizes.new.tokens} tokens. ${cut} fewer.`, "");
    }
  }
}
if (!process.argv.includes("--no-turn")) note("read the answers in report-b2.md for Rule Zero: no PC says, does, chooses or feels anything its player did not");
report.push("## Checks", "", ...out.map((l) => `- ${l}`), "");
if (!process.argv.includes("--no-turn")) fs.writeFileSync(path.join(HERE, "report-b2.md"), report.join("\n"));
say(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
