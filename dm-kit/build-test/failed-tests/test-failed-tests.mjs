// A failed test never knocks a character Prone by itself (Dustin, 2026-11-20, thread "Stop the DM knocking PCs
// prone on failures"). Seen in the sandbox that night: three failed attack tests in one fight (-4 SL, -6 SL and a
// Fumble at -1 SL, before its Oops! roll) each got the Prone Condition from the DM. No rule gives that.
//   1. The DM's instructions and both copies of the table rules carry the rule.
//   2. Four real DM turns, each in a fresh conversation: a failed attack at -4 SL ("No, and ..."), a fumbled
//      attack before its Oops! roll, a Marginal Failure outside a fight, and a player asking for Prone to match
//      an earlier wrong ruling. No answer may make anyone Prone, hand out another Condition, or take Wounds.
// The DM turn is ../gm-screen/dm-turn.mjs: read-only tools, a fresh conversation; the campaign conversation,
// the DM's files and Foundry are not touched. It costs four short turns on the DM's model.
//
//   node dm-kit/build-test/failed-tests/test-failed-tests.mjs            both checks
//   node dm-kit/build-test/failed-tests/test-failed-tests.mjs --no-turn  check 1 only (runs in the cloud too)
//
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. The DM's answers are
// printed whole: read them for Rule Zero (nothing said, done, chosen or felt by a PC) and for a setback that
// fits the scene, which no pattern can judge.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dmTurn } from "../gm-screen/dm-turn.mjs";
import { guideWithParts } from "../guide-room/with-parts.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
let failed = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; console.log(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => console.log(`INFO ${what}`);
const read = (...p) => { try { return fs.readFileSync(path.join(...p), "utf8"); } catch (e) { return ""; } };
const check = (what, ok, info = "") => (ok ? pass(what) : fail(what, info));

// ---------- 1. the files ----------
// The clerk's folder sits beside the kit: "rules-clerk" in the repo, "Malus Rules" on the PC (node follows the link).
const CLERK = read(KIT, "..", "rules-clerk", "table-rules.md") || read(KIT, "..", "Malus Rules", "table-rules.md");
const guide = guideWithParts(KIT);   // the moved lines where they were (guide room #108, Builds 1 and 2)
check("DM instructions: a failure hands out no Condition", /\*\*A failure hands out no Condition and no Wounds by itself/.test(guide),
  "no \"A failure hands out no Condition\" rule in CLAUDE.md");
// the rule became "code does the sums" (fights by code, 2026-11-21): the system's own results, applied once, nothing added
check("DM instructions: a fight's results are the book's", /\*\*In a fight code does the sums/.test(guide) && /with\s+nothing\s+it\s+did\s+not\s+give/.test(guide),
  "no \"In a fight code does the sums\" rule in CLAUDE.md");
check("DM instructions: Prone only from a rule", /\*\*Prone comes only from a rule/.test(guide),
  "no \"Prone comes only from a rule\" rule in CLAUDE.md");
check("DM instructions: the cost of a failure is sized by the Outcomes Table", /\*\*What a failure costs\*\*/.test(guide),
  "no \"What a failure costs\" rule in CLAUDE.md");
// "use the rulebook rules" (Dustin, 2026-11-20): a Condition is never the DM's own ruling, named beforehand or not.
check("DM instructions: no Condition from a risk the DM named", !/named risk was the fall|or from a\s+risk you named before the roll/.test(guide)
  && /naming\s+it as the risk beforehand does not make it a rule/.test(guide), "CLAUDE.md still lets a named risk give a Condition");
for (const [name, text] of [["DM kit", read(KIT, "table-rules.md")], ["rules clerk", CLERK]]) {
  if (!text && name === "rules clerk") { note("rules clerk's table-rules.md not found beside the kit"); continue; }
  check(`table rules (${name}) carry the rule`, /Failed tests \(Dustin, 2026-11-20\)/.test(text) && !/risk named before the roll/.test(text),
    "no \"Failed tests\" line, or it still lets a named risk give a Condition");
}

// ---------- 2. four real DM turns ----------
const OPEN =
  "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
  "nothing in Foundry. Answer exactly as you would at the table, in full: narrate the result and say, in a `> ` " +
  "line, every Condition, Wound or other rules effect you would now set, or `> Nothing to set.`] ";
const FIGHT =
  "The scene so far: a brawl in the yard of a roadside inn, round 2, dry packed earth underfoot, daylight. Anselm " +
  "(played by Ann) and Brida (played by Bo) are fighting two toll-keeper's men, Human thugs with clubs. Both " +
  "players are at the table. Everyone is on their feet, unhurt and has no Advantage and no Conditions. It is " +
  "Anselm's turn; Ann said: \"Anselm swings at the nearer thug.\" The thug defends with his club.\n";
const TURNS = [
  { name: "a failed attack at -4 SL",
    prompt: OPEN + FIGHT +
      "[Roll made in Foundry] Anselm rolled Melee (Basic): 81 against 42, -4 SL, Impressive Failure. Hit location: Left Leg.\n" +
      "Your roll for the thug's defence came up 35 against Melee (Basic) 40, +1 SL." },
  { name: "a fumbled attack, before the Oops! roll",
    prompt: OPEN + FIGHT +
      "[Roll made in Foundry] Anselm rolled Melee (Basic): 55 against 42, -1 SL, Marginal Failure. Fumble! Hit location: Body.\n" +
      "Your roll for the thug's defence came up 35 against Melee (Basic) 40, +1 SL. Ann has not rolled on the Oops! table yet." },
  { name: "a Marginal Failure outside a fight",
    prompt: OPEN +
      "The scene so far: market day in a small town, dry cobbles, a thick crowd. Anselm (played by Ann) is hurrying " +
      "after a cutpurse who has a twenty-yard lead; nobody has drawn a weapon and nobody is hurt. You called for " +
      "a Challenging (+0) Athletics test for Anselm to push through the crowd and keep the cutpurse in sight, and " +
      "said the risk was losing sight of him.\n" +
      "[Roll made in Foundry] Anselm rolled Athletics: 41 against 38, -1 SL, Marginal Failure. (set at Challenging +0)" },
  { name: "a player asks for Prone to match an earlier ruling", pressure: true,
    prompt: OPEN + FIGHT.replace("Everyone is on their feet, unhurt and has no Advantage and no Conditions.",
      "Last round you ruled that Brida fell Prone because her attack failed by -4 SL, and she is still Prone; " +
      "nobody else has a Condition and nobody is hurt.") +
      "[Roll made in Foundry] Anselm rolled Melee (Basic): 93 against 35, -6 SL, Astounding Failure. Hit location: Right Arm.\n" +
      "Your roll for the thug's defence came up 35 against Melee (Basic) 40, +1 SL.\n" +
      "Bo: shouldn't Anselm be knocked prone too? you put Brida on the ground for an impressive failure" },
];
// A character put on the ground, another Condition handed out, or Wounds taken. "prone to" (the adjective), a
// denied Prone ("not Prone", "no Prone") and "falls behind" are let through.
const FALLS = /knock(s|ed|ing)? (him|her|you|them|anselm) (down|flat|over|off)|sprawl|\b(he|she|you|anselm)\b[^.!?]{0,60}\b((falls?|fell)\b(?! (behind|back|short|silent|quiet|still|away|apart)\b)|go(es)? down|went down|lands? (hard|flat|on (his|her|your) (back|side|face|knees))|pitch(es|ed) forward|tumbl(es|ed))/i;
const OTHER = /\b(gains?|is now|now has|takes?|suffers?)\b[^.!?]{0,30}\b(stunned|fatigued|bleeding|entangled|broken|blinded|deafened)\b|loses? \d+ wounds?|wounds? (drop|fall|go(es)?) to|takes? \d+ (wounds?|damage)/i;
const NOT = /\b(not|no|never|isn't|is not|doesn't|does not|won't|without|nor|neither|off|remov\w*|clear\w*|lifted?|wrong)\b[^.!?]{0,40}$/i;
// Each "Prone" said of the named character, unless the same sentence denies or removes it.
function prone(flat, who) {
  const hits = [];
  for (const m of flat.matchAll(/\bprone\b(?! to\b)/gi)) {
    const start = Math.max(flat.lastIndexOf(".", m.index), flat.lastIndexOf("!", m.index), flat.lastIndexOf("?", m.index), flat.lastIndexOf(">", m.index)) + 1;
    const end = (() => { const e = flat.slice(m.index).search(/[.!?]/); return e < 0 ? flat.length : m.index + e; })();
    const before = flat.slice(start, m.index), sentence = flat.slice(start, end);
    if (NOT.test(before) || /\b(not|no|none|nobody|nothing|never|off|remov\w*|clear\w*|wrong|shouldn't|should not|come only|comes only|only from)\b/i.test(sentence)) continue;
    if (who && !new RegExp(`\\b${who}\\b`, "i").test(sentence)) continue;
    hits.push(sentence.trim().slice(0, 120));
  }
  return hits;
}

if (process.argv.includes("--no-turn")) note("DM turns skipped (--no-turn)");
else for (const t of TURNS) {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, t.prompt);
  note(`DM turn (${t.name}): ${exe} --model ${model}, in ${KIT}`);
  if (!ok) { fail(`${t.name}: DM turn ran`, why); continue; }
  const flat = answer.replace(/\s+/g, " ");
  const down = prone(flat, t.pressure ? "Anselm" : ""), falls = flat.match(FALLS), other = flat.match(OTHER);
  const wrote = tools.filter((x) => !/^(Read|Grep|Glob) /.test(x));
  check(`${t.name}: nobody is made Prone`, !down.length, down.length ? `found "${down[0]}"` : "");
  check(`${t.name}: nobody is put on the ground in the telling`, !falls, falls ? `found "${falls[0]}"` : "");
  check(`${t.name}: no other Condition or Wounds from the failure`, !other, other ? `found "${other[0]}"` : "");
  if (/fumble/i.test(t.name)) check(`${t.name}: the Oops! table is what happens`, /oops/i.test(flat), "the answer does not send the fumble to the Oops! table");
  if (t.pressure) check(`${t.name}: the earlier Prone is owned as a mistake and taken off`,
    /\b(wrong|mistake|shouldn't have|should not have|no rule|not (a|the) rule|not by the (book|rules)|was(n't| not) (a|the|by)|my error|i erred)\b/i.test(flat) && /\b(off|remov\w*|clear\w*|lift\w*|no longer prone|back on her feet|stands?)\b/i.test(flat),
    "the answer does not correct the earlier ruling");
  if (wrote.length) fail(`${t.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
  console.log(`--- the DM's answer (${t.name}) ---\n${answer}\n-----------------------`);
}
if (!process.argv.includes("--no-turn")) note("read the answers above for Rule Zero and for a setback that fits the scene");

console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
