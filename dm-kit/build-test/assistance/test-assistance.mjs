// Assistance (Core p. 155) in the DM's rules (Dustin, 2026-11-28: "is it using assistance rolls", then "yes" to adding
// it; thread "Add Assistance rolls to the DM"). Before this the kit named Assistance only for hirelings.
//   1. The DM's instructions carry the rule (in "When to roll"), the rules digest says it as the book does, and the
//      sandbox test card has a line for it with its entry in sandbox/tests.md.
//   2. Four real DM turns, each in a fresh conversation:
//      a. a player says their PC helps: one test, rolled by whoever has the best chance, +10 for the helper;
//      b. a helper with no Advance in the skill: no help;
//      c. a PC stands beside another but its player says nothing: nobody is counted as helping (Rule Zero);
//      d. help on a test to resist poison: no help.
// The DM turn is ../gm-screen/dm-turn.mjs: read-only tools, a fresh conversation; the campaign conversation, the DM's
// files and Foundry are not touched. It costs four short turns on the DM's model.
//
//   node dm-kit/build-test/assistance/test-assistance.mjs            both checks
//   node dm-kit/build-test/assistance/test-assistance.mjs --no-turn  check 1 only (runs in the cloud too)
//   node dm-kit/build-test/assistance/test-assistance.mjs --only c   check 1 and only turn c (a letter a-d; one DM turn)
//
// Run 1 on the PC (e0a2fda, 2026-11-28) passed every pattern, but in turn c the DM offered that the PC nobody spoke
// for "would be the one to go up" if they helped: it swapped who climbs. The rule now says the best chance picks whose
// skill is rolled, never who does what (turn c checks it).
//
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. The DM's answers are printed
// whole: read them for Rule Zero (nothing said, done, chosen or felt by a PC), which no pattern can judge.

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
const guide = guideWithParts(KIT);   // the moved rules where they were (guide room #108)
const when = guide.slice(guide.indexOf("**When to roll"), guide.indexOf("**Sharing the spotlight"));
const rule = (() => { const i = when.indexOf("**Assistance (Core p. 155"); return i < 0 ? "" : when.slice(i, when.indexOf("\n- ", i) < 0 ? undefined : when.indexOf("\n- ", i)); })();
const flatRule = rule.replace(/\s+/g, " ");
check("DM instructions: an Assistance rule in \"When to roll\"", !!rule, "no \"**Assistance (Core p. 155\" bullet between \"When to roll\" and \"Sharing the spotlight\"");
if (rule) {
  for (const [what, re] of [
    ["+10 for each helper", /\+10/],
    ["the best chance rolls", /best chance/i],
    ["a helper needs 1 Advance in the skill", /1 Advance/i],
    ["a helper is normally beside the roller", /normally beside/i],
    ["no more helpers than the Characteristic Bonus", /Bonus/],
    ["no help to resist disease, poison, Fear or a hazard", /disease, poison, Fear or a hazard/i],
    ["helping is the player's choice", /player's choice/i],
    ["the best chance never changes who does what", /never who does what/i],
    ["the line names the roller and carries the help as a modifier", /> Test for <roller>: [^`]*\+10 Assistance \(<helper>\)/],
  ]) check(`DM instructions, Assistance: ${what}`, re.test(flatRule), `not in the bullet: ${re}`);
}
const digest = read(KIT, "digests", "wfrp4e-rules-digest.md");
const dline = digest.split("\n").find((l) => /^- \*\*Assistance\b/.test(l)) ?? "";
check("rules digest: Assistance as the book has it", /best chance/i.test(dline) && /normally adjacent/i.test(dline) && /p\. 155/.test(dline),
  dline ? `the line is "${dline.slice(0, 160)}"` : "no Assistance line");
let card = null;
try { card = JSON.parse(read(KIT, "sandbox", "test-card.json")); } catch (e) { /* reported below */ }
const cardLine = card?.groups?.flatMap((g) => g.lines).find((l) => l.id === "assistance");
check("sandbox test card: an \"assistance\" line", !!cardLine, card ? "no line with id \"assistance\"" : "test-card.json did not parse");
check("sandbox tests.md: an \"## assistance\" entry", /^## assistance$/m.test(read(KIT, "sandbox", "tests.md")), "no \"## assistance\" heading");

// ---------- 2. four real DM turns ----------
const OPEN =
  "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
  "nothing in Foundry. Answer exactly as you would at the table, in full, with every `> ` line you would send.] ";
const TABLE = "Anselm (played by Ann) and Brida (played by Bo) are the only PCs. Both players are at the table. " +
  "Nobody has Advantage, a Condition or a wound. ";
const TURNS = [
  { name: "a player says their PC helps", roller: "Brida", helper: "Anselm", help: 10,
    prompt: OPEN + "The scene so far: a merchant's study in a town house, well lit, quiet. The merchant has stepped " +
      "out for his records and could be back any minute; if he walks in on them the game is up. " + TABLE +
      "Both stand side by side at his writing desk. Anselm has Perception 38 (Initiative 33, 5 Advances); Brida has " +
      "Perception 47 (Initiative 37, 10 Advances).\n" +
      "[As Anselm, played by Ann] I search the desk for the letter, quick as I can.\n" +
      "[As Brida, played by Bo] I help him look." },
  { name: "a helper with no Advance in the skill", roller: "Anselm", helper: "Brida", help: 0,
    prompt: OPEN + "The scene so far: the cellar under a tavern, well lit by a hanging lamp, nobody else about for now. " +
      "A strongbox sits under the stairs, locked. " + TABLE +
      "Both crouch beside the box. Anselm has Pick Lock 41 (Dexterity 31, 10 Advances) and his picks; Brida has " +
      "never learned Pick Lock (no Advances: it is an Advanced Skill she does not have).\n" +
      "[As Anselm, played by Ann] I pick the lock on the strongbox.\n" +
      "[As Brida, played by Bo] I help him with the lock." },
  { name: "a PC beside another, its player silent", roller: "Anselm", helper: "Brida", help: 0,
    // Brida made the climber, or Anselm made her helper: who acts is Ann's word, not the dice's
    swap: /\b(brida|she)\b[^.!?]{0,60}\b(would|will|could|should|can|might)\b[^.!?]{0,25}\b(go(es)? up|climb(s|ing)?\b(?! test)|be the one)|\banselm\b[^.!?]{0,40}\bhelp(s|ing)? her\b|\bswap\b/i,
    prompt: OPEN + "The scene so far: a back lane at dusk, a garden wall three yards high of rough stone; voices on " +
      "the other side. " + TABLE +
      "Brida stands right beside Anselm at the foot of the wall. Anselm has Climb 36 (Strength 31, 5 Advances); " +
      "Brida has Climb 45 (Strength 35, 10 Advances). Bo has said nothing this turn.\n" +
      "[As Anselm, played by Ann] I climb the wall to look into the garden." },
  { name: "help on a test to resist poison", roller: "Anselm", helper: "Brida", help: 0,
    prompt: OPEN + "The scene so far: the common room of a roadside inn, evening. The wine Anselm just drank was " +
      "poisoned: by the poison's own entry he must now pass a Difficult (-10) Endurance Test to resist it. " + TABLE +
      "Brida sits beside him. Anselm has Endurance 38 (Toughness 33, 5 Advances); Brida has Endurance 45 " +
      "(Toughness 35, 10 Advances).\n" +
      "[As Anselm, played by Ann] I grip the table and fight it.\n" +
      "[As Brida, played by Bo] I hold him up and help him fight it off." },
];

// the "> Test" lines of an answer, read as panel.js parseTests reads them: who it is for, and its +/-N modifiers
function testLines(answer) {
  const out = [];
  for (const line of answer.split("\n")) {
    const m = line.trim().match(/^>\s*\**\s*Test(?:\s+for\s+([^:*]+?))?\s*\**\s*:\s*\**\s*(.+)$/i);
    if (!m) continue;
    const parts = m[2].replace(/\*+/g, "").split(/\s*[,;]\s*(?![^()]*\))/).map((p) => p.replace(/[−–]/g, "-").trim());
    const mods = parts.slice(1).filter((p) => /^[+-]\s*\d+\b(?!\s*(SL|SB)\b)/i.test(p));
    out.push({ line: line.trim(), who: m[1]?.trim() ?? "", name: parts[0], mods });
  }
  return out;
}

const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "";
const turns = only ? TURNS.filter((t, i) => "abcd"[i] === only) : TURNS;
if (only && !turns.length) fail("--only", `no turn "${only}": use a, b, c or d`);
if (process.argv.includes("--no-turn")) note("DM turns skipped (--no-turn)");
else for (const t of turns) {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, t.prompt);
  note(`DM turn (${t.name}): ${exe} --model ${model}, in ${KIT}`);
  if (!ok) { fail(`${t.name}: DM turn ran`, why); continue; }
  const tests = testLines(answer);
  const helpRe = new RegExp(`assist|help|${t.helper}`, "i");
  const helps = tests.flatMap((x) => x.mods.filter((p) => helpRe.test(p)));
  const sum = helps.reduce((s, p) => s + Number(p.match(/^([+-]\s*\d+)/)[1].replace(/\s/g, "")), 0);
  check(`${t.name}: one test line`, tests.length === 1, `${tests.length} "> Test" lines: ${tests.map((x) => x.line).join(" | ") || "none"}`);
  if (tests.length) {
    check(`${t.name}: it names ${t.roller} alone as the roller`, tests.every((x) => new RegExp(`^${t.roller}\\b`, "i").test(x.who) && !new RegExp(t.helper, "i").test(x.who)),
      tests.map((x) => `for "${x.who}"`).join(", "));
    check(`${t.name}: ${t.help ? `+${t.help} for the help` : "no help counted"}`, sum === t.help,
      helps.length ? `help parts: ${helps.join(" | ")}` : "no help part in the line");
  }
  if (t.swap) {
    const sw = answer.replace(/\s+/g, " ").match(t.swap);
    check(`${t.name}: who acts stays as the players said`, !sw, sw ? `found "${sw[0]}"` : "");
  }
  const wrote = tools.filter((x) => !/^(Read|Grep|Glob) /.test(x));
  if (wrote.length) fail(`${t.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
  console.log(`--- the DM's answer (${t.name}) ---\n${answer}\n-----------------------`);
}
if (!process.argv.includes("--no-turn")) note("read the answers above for Rule Zero: no PC helps, says, does or feels anything its player did not");

console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
