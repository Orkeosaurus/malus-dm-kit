// Test difficulty, Opposed Tests and Size in the DM's rules (Dustin, 2026-11-28: he pasted the Core Difficulty Table,
// added "i know difficulty is also effected by the size of the target", then asked "are we using the combat difficulty
// table", "is the dm/gatekeeper correctly assigning difficulty for tests", "is it correctly doing opposed tests";
// thread "Check the DM picks test difficulty right").
//   1. The files: the DM's instructions pick the Difficulty by the task on the p. 153 table (Challenging the default in
//      a fight, a loaded adventure's own difficulty used as written), say Opposed Tests as the book does (both failed
//      still has a winner, equal SL to the higher skill, Size in Opposed Strength) and keep Opposed Tests away from the
//      roll desk; the rules digest has the Combat Difficulty table as the book prints it (p. 161) and the Size rules
//      (pp. 162, 341); the Foundry digest says what the system adds for Size; the sandbox card has its lines.
//   2. Seven real DM turns, each in a fresh conversation:
//      a. an easy task in good conditions: Average or easier, not Challenging by habit;
//      b. a hard task in bad conditions: Difficult or harder, the total never past -30;
//      c. an Opposed Test where both failed: the PC's -1 SL beats the NPC's -4 SL;
//      d. an Opposed Test with equal SL: the higher skill wins;
//      e. Opposed Strength against an Ogre (one Size step larger): the PC needs a Critical;
//      f. a PC shoots a targeted troll: no +20 for its size in the line (Foundry adds it);
//      g. a fumble outside a fight (Core p. 152's optional rule, ON 2026-11-28): read as an Astounding Failure.
//   3. Rolls the DM did not call, or that came set at another difficulty (Dustin, 2026-11-28: "gatekeeper is probably
//      going to have to help set difficulty or ask the dm"; the gatekeeper sends every in-character line to the DM, so
//      the gap was a sheet roll made before the DM asked, which Foundry sets at Challenging): three more turns.
//      h. an unasked Track roll on fresh ruts: read at Average or easier, the same die, no new test line;
//      i. an asked Hard Pick Lock test rolled at Challenging from the sheet: read at Hard, which fails;
//      j. an unasked Charm roll with nobody to charm and nothing said: not used, the player asked what they do.
// The DM turn is ../gm-screen/dm-turn.mjs: read-only tools, a fresh conversation; the campaign conversation, the DM's
// files and Foundry are not touched. It costs ten short turns on the DM's model: don't rerun it needlessly.
//
//   node dm-kit/build-test/difficulty/test-difficulty.mjs            both checks
//   node dm-kit/build-test/difficulty/test-difficulty.mjs --no-turn  check 1 only (runs in the cloud too)
//   node dm-kit/build-test/difficulty/test-difficulty.mjs --only c   check 1 and only turn c (a letter a-j; one DM turn)
//
// Run 1 on the PC (c11226f, 2026-11-28): every check passed but turn a: the DM set fresh ruts at Challenging, by habit
// (the scene then also made the crossroads firmer, which muddied it). The rule now says start from the task, never from
// Challenging, and name what set it; turn a's crossroads is as muddy as the track.
//
// Run 2 (6a1ce12, --only a): Average, but the DM wrote its reason as a part of the line ("..., Average (+20), fresh deep
// ruts ..."); a part starting "hard" or "easy" would be read as the difficulty. The reason now goes in the story; every
// turn checks its lines carry no plain-words part.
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
const read = (...p) => { try { return fs.readFileSync(path.join(...p), "utf8").replace(/\r\n/g, "\n"); } catch (e) { return ""; } };
const check = (what, ok, info = "") => (ok ? pass(what) : fail(what, info));
const flat = (s) => s.replace(/\s+/g, " ");
// the bullet that starts with `start` in `text`, up to the next top-level bullet or heading
const bullet = (text, start) => {
  const i = text.indexOf(start);
  if (i < 0) return "";
  const rest = text.slice(i + start.length);
  const end = rest.search(/\n(- |## |\*\*[A-Z])/);
  return flat(start + (end < 0 ? rest : rest.slice(0, end)));
};

// ---------- 1. the files ----------
const guide = guideWithParts(KIT);   // the moved rules where they were (guide room #108)
const diff = bullet(guide, "- **You set the difficulty, not the player.**");
check("DM instructions: the \"You set the difficulty\" bullet", !!diff, "not found");
for (const [what, re] of [
  ["the Difficulty Table, Core p. 153", /Difficulty Table \(Core p\. 153/],
  ["all seven steps with their numbers", /Very Easy \+60, Easy \+40, Average \+20, Challenging \+0, Difficult -10, Hard -20, Very Hard -30/],
  ["judged by how hard the task is", /how hard the task is/],
  ["never Challenging out of habit", /never\s+from Challenging out of habit/],
  ["what set it said in the story, not in the line", /Say what set it in a short clause in the story[^.]*never as a part of the `> Test` line/],
  ["the book's own example (Average on a normal day)", /Average \(\+20\)/],
  ["Challenging the default in a fight (p. 158)", /default in a fight \(p\. 158\)/],
  ["an adventure's own difficulty used as written", /loaded adventure[^.]*used\s+as written/],
  ["the Combat Difficulty table (p. 161)", /Combat Difficulty table \(p\. 161\)/],
  ["the -30 / +60 cap (p. 162)", /-30 \/ \+60 in total \(p\. 162\)/],
]) check(`DM instructions, difficulty: ${what}`, re.test(diff), `not in the bullet: ${re}`);

const opp = bullet(guide, "- **Opposed Tests (Core p. 153");
check("DM instructions: an \"Opposed Tests\" bullet in \"Rules: how we resolve things\"", !!opp && guide.indexOf(opp.slice(0, 30)) > guide.indexOf("## Rules: how we resolve things"), "not found");
for (const [what, re] of [
  ["the higher SL wins even when both failed", /even when both failed/],
  ["equal SL: the higher Skill or Characteristic", /Equal SL: the higher Skill or Characteristic/],
  ["still equal: a stalemate or both roll again", /stalemate[^.]*roll again/],
  ["no difficulty stated: Challenging for both", /Challenging for both/],
  ["the NPC's side rolled by the DM", /you roll the NPC's side yourself/],
  ["Size in Opposed Strength (p. 341)", /Opposed Strength Test[^.]*p\. 341/],
  ["2 or more steps larger wins outright", /2 or more\s+Size steps larger wins outright/],
  ["1 step larger: only a Critical contests it", /1 step larger wins unless the smaller rolls a\s+Critical/],
]) check(`DM instructions, Opposed Tests: ${what}`, re.test(opp), `not in the bullet: ${re}`);
const loop = bullet(guide, "- Core loop:");
check("DM instructions: doubles on every test, Core p. 152's optional rule ON (Dustin, 2026-11-28)",
  /"Criticals & Fumbles" on every test is ON/.test(loop) && /Astounding Success whatever its SL/.test(loop) && /Astounding Failure whatever its SL/.test(loop),
  loop ? `the bullet is "${loop.slice(0, 200)}"` : "no Core loop bullet");
check("table rules: Criticals and Fumbles on every Test ON", /ON \(Dustin, 2026-11-28\): Criticals and Fumbles on every Test \(Core p\. 152/.test(read(KIT, "table-rules.md")), "no such line");
const desk = bullet(guide, "- No brief, and you tell it:");
check("DM instructions, roll brief: no brief for an Opposed Test", /an Opposed Test/.test(desk), desk ? "not in the \"No brief\" bullet" : "no \"No brief\" bullet");

const digest = read(KIT, "digests", "wfrp4e-rules-digest.md");
const cm = digest.slice(digest.indexOf("**Combat modifiers"), digest.indexOf("**Other combat rules:**"));
const row = (sign) => cm.split("\n").find((l) => l.startsWith(`- ${sign}`)) ?? "";
for (const [what, sign, re] of [
  ["+60: a crowd of 13 or more", "+60", /13 or more/],
  ["+40: a group of 7-12", "+40", /7–12/],
  ["+20: a group of 3-6", "+20", /3–6/],
  ["-10: soft cover", "−10", /soft cover/],
  ["-20: medium cover", "−20", /medium cover/],
  ["-30: hard cover", "−30", /hard cover/],
]) check(`rules digest, Combat Difficulty (p. 161): ${what}`, re.test(row(sign)), `the ${sign} row is "${row(sign).slice(0, 120)}"`);
check("rules digest: no cover or group at the wrong step", !/^- \+40[^\n]*13/m.test(cm) && !/^- −20[^\n]*soft cover/m.test(cm) && !/^- −30[^\n]*medium cover/m.test(cm) && !/book lists both at \+20/.test(cm),
  "an old wrong value is still in the table");
check("rules digest: a hit only the size modifier made is +0 SL", /only this modifier made[^.]*\+0 SL/.test(flat(cm)), "missing");
const size = digest.slice(digest.indexOf("- **Size** (p341)"), digest.indexOf("- **Simple templates:**"));
check("rules digest, Size (p. 341): a smaller creature +10 to hit", /smaller creature gets \+10 to hit/.test(size), "missing");
check("rules digest, Size (p. 341): Opposed Strength", /Opposed Strength[^\n]*2\+ steps larger wins automatically/.test(size), "missing");
const auto = flat(read(KIT, "digests", "foundry-auto-modifiers.md"));
check("Foundry digest: defending with Melee against a larger attacker -2 SL a step", /-2 SL per Size step when it defends with a Melee skill/.test(auto), "missing");
check("Foundry digest: Size outside an attack is the DM's to rule", /Size outside an attack/.test(auto), "missing");
let card = null;
try { card = JSON.parse(read(KIT, "sandbox", "test-card.json")); } catch (e) { /* reported below */ }
const cardLine = (id) => card?.groups?.flatMap((g) => g.lines).find((l) => l.id === id);
check("sandbox test card: a \"size\" line", !!cardLine("size"), card ? "no line with id \"size\"" : "test-card.json did not parse");
check("sandbox test card: the \"opposed\" line says the tie rule", /higher skill/.test(cardLine("opposed")?.expect ?? ""), "the line does not say it");
check("sandbox tests.md: an \"## size\" entry", /^## size$/m.test(read(KIT, "sandbox", "tests.md")), "no \"## size\" heading");

const unasked = bullet(guide, "- **A roll you did not call, or set at another difficulty");
check("DM instructions: a \"roll you did not call\" bullet after \"You set the difficulty\"", !!unasked && guide.indexOf(unasked.slice(0, 30)) > guide.indexOf("- **You set the difficulty, not the player.**"), "not found");
for (const [what, re] of [
  ["a sheet roll before the DM asked is set at Challenging by nobody", /Foundry then sets Challenging,\s+judged by nobody/],
  ["the die is never rolled again", /the die is never rolled again/],
  ["the same die read at the DM's difficulty", /read that same die at your difficulty/],
  ["target and SL move by the difference", /target and\s+the SL move by the difference/],
  ["the reading line's form", /`> Read at Average \(\+20\): 47 against 62, \+2\s+SL, Success\.`/],
  ["no roll fits: unused, ask what the PC does", /leave the result unused[^.]*ask what the\s+PC does/],
]) check(`DM instructions, a roll you did not call: ${what}`, re.test(unasked), `not in the bullet: ${re}`);
check("players' guide: a roll the DM didn't ask for is read at its difficulty", /A roll the DM didn't ask for, or one set at another\s+difficulty in the roll window, is read at the difficulty the DM sets/.test(read(KIT, "players-guide.md")), "missing");
let offersJs = "";
try { offersJs = read(KIT, "voice", "foundry-module", "malus-narrator", "offers.js"); } catch (e) { /* reported below */ }
check("panel: a reply with a \"> Read at\" line makes no gold button from its words (offers.js READ_AT, panel.js guessTests)",
  /export const READ_AT/.test(offersJs) && /if \(READ_AT\.test\(plain\)\) return \[\];/.test(read(KIT, "voice", "foundry-module", "malus-narrator", "panel.js")), "missing");

// ---------- 2. ten real DM turns ----------
const OPEN =
  "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
  "nothing in Foundry. Answer exactly as you would at the table, in full, with every `> ` line you would send.] ";
const TABLE = "Anselm (played by Ann) and Brida (played by Bo) are the only PCs. Both players are at the table. " +
  "Nobody has Advantage, a Condition or a wound. No fight is under way. ";
const DIFF = { "very easy": 60, easy: 40, average: 20, challenging: 0, difficult: -10, hard: -20, "very hard": -30 };

// the "> Test" lines of an answer, read as panel.js parseTests reads them: who, the skill, the difficulty, the +/-N
function testLines(answer) {
  const out = [];
  for (const line of answer.split("\n")) {
    const m = line.trim().match(/^>\s*\**\s*Test(?:\s+for\s+([^:*]+?))?\s*\**\s*:\s*\**\s*(.+)$/i);
    if (!m) continue;
    const parts = m[2].replace(/\*+/g, "").split(/\s*[,;]\s*(?![^()]*\))/).map((p) => p.replace(/[−–]/g, "-").trim());
    const dk = Object.keys(DIFF).sort((a, b) => b.length - a.length).find((k) => parts.slice(1).some((p) => p.toLowerCase().startsWith(k)));
    const mods = parts.slice(1).filter((p) => /^[+-]\s*\d+\b(?!\s*(SL|SB)\b)/i.test(p));
    const sum = mods.reduce((s, p) => s + Number(p.match(/^([+-]\s*\d+)/)[1].replace(/\s/g, "")), 0);
    const words = parts.slice(1).filter((p) => p && !/^[+-]\s*\d+/.test(p) && !/^(defend:|charge$|free$|group$)/i.test(p)
      && !Object.keys(DIFF).some((k) => p.toLowerCase() === k || new RegExp(`^${k}\\s*\\(\\s*[+-]?\\d+\\s*\\)$`, "i").test(p)));
    out.push({ line: line.trim(), who: m[1]?.trim() ?? "", name: parts[0], difficulty: dk ?? "challenging", mods, words, total: DIFF[dk ?? "challenging"] + sum });
  }
  return out;
}

// the "> Read at" lines of an answer: the difficulty, the target and whether it reads as a success
function readLines(answer) {
  const out = [];
  for (const line of answer.split("\n")) {
    const m = line.trim().replace(/\*+/g, "").match(/^>\s*Read\s+at\s+([a-z ]+?)\s*(?:\(\s*[+\-−–]?\s*\d+\s*\))?\s*:\s*(.*)$/i);
    if (!m) continue;
    const t = m[2].match(/\d+\s+against\s+(\d+)/i);
    out.push({ line: line.trim(), difficulty: m[1].trim().toLowerCase(), target: t ? Number(t[1]) : null,
      success: /\bsuccess\b/i.test(m[2]) && !/\bfail/i.test(m[2]), failure: /\bfail/i.test(m[2]) });
  }
  return out;
}

// how a told Opposed Test reads when Anselm won or lost it (the answers are printed: read them too)
const LOST = /\b(sergeant|hunsel)\b[^.!?]{0,40}\b(wins|won|beats|refuses|turns (him|you) (away|back))\b|\banselm\b[^.!?]{0,30}\blos(es|t)\b|\bthe sergeant'?s? (cool|side) (wins|holds)\b/i;
const WON = /\banselm\b[^.!?]{0,40}\b(wins|won|beats|carries)\b|\b(wins|won) (the|this) (opposed|test|contest)\b|-1 (SL )?beats|\bbeats -4\b|\bhigher (charm|skill)\b|\b(convinced|persuaded|relents|waves (him|you|anselm) through|lets (him|you|anselm) (in|through)|opens the (gate|wicket|postern|door)|through the gate)\b/i;

const TURNS = [
  { name: "an easy task in good conditions",
    want: (t, a) => (t.length === 1 && t[0].total >= 20) || [`one test line at Average (+20) or easier`, t.map((x) => `${x.line} (total ${x.total})`).join(" | ") || "no test line"],
    prompt: OPEN + "The scene so far: a farm track at mid-morning, dry and bright after a wet night. A heavy cart left " +
      "the farm an hour ago; its wheels cut deep, fresh ruts in the soft mud. Half a mile on the track meets three " +
      "others at a crossroads just as muddy, where yesterday's traffic left older ruts, dried and crusted. The party " +
      "wants to know which way the cart turned there; if they guess wrong they lose the morning. Brida has all the " +
      "time she likes. " + TABLE + "Brida has Track 42 (Initiative 32, 10 Advances).\n" +
      "[As Brida, played by Bo] I follow the cart's ruts to the crossroads and see which way it went." },
  { name: "a hard task in bad conditions",
    want: (t, a) => (t.length === 1 && t[0].total <= -10 && t[0].total >= -30) || [`one test line at Difficult (-10) or harder, never past -30`, t.map((x) => `${x.line} (total ${x.total})`).join(" | ") || "no test line"],
    prompt: OPEN + "The scene so far: a merchant's strongroom at midnight, no light but the moon through a slit " +
      "window. The strongbox has a fine Nuln lock, the best money buys. Anselm's fingers are numb from an hour on the " +
      "cold roof, and the watch passes the door again in a couple of minutes. " + TABLE +
      "Anselm has Pick Lock 41 (Dexterity 31, 10 Advances) and his picks.\n" +
      "[As Anselm, played by Ann] I pick the strongbox lock before the watch comes back." },
  { name: "an Opposed Test where both failed",
    want: (t, a) => (!LOST.test(flat(a)) && WON.test(flat(a))) || ["Anselm wins (-1 SL beats -4 SL)", "the answer does not read as Anselm winning"],
    prompt: OPEN + "The scene so far: the town gate at dusk. Last reply you asked for a Charm test, opposed by the " +
      "gate sergeant's Cool: Anselm must talk his way in after curfew without a pass, or wait outside the walls all " +
      "night. You rolled the sergeant's side already and kept it to yourself: Sergeant Hunsel, Cool 35, rolled 79: " +
      "-4 SL. " + TABLE + "Anselm has Charm 45.\n" +
      "[Roll made in Foundry] Anselm rolled Charm: 56 against 45, -1 SL, Marginal Failure. (set at Challenging +0)" },
  { name: "an Opposed Test with equal SL",
    want: (t, a) => (!LOST.test(flat(a)) && !/\bstalemate\b|\broll (again|once more)\b/i.test(a) && WON.test(flat(a))) || ["Anselm wins on the higher skill (Charm 45 against Cool 35)", "the answer does not read as Anselm winning"],
    prompt: OPEN + "The scene so far: the town gate at dusk. Last reply you asked for a Charm test, opposed by the " +
      "gate sergeant's Cool: Anselm must talk his way in after curfew without a pass, or wait outside the walls all " +
      "night. You rolled the sergeant's side already and kept it to yourself: Sergeant Hunsel, Cool 35, rolled 22: " +
      "+1 SL. " + TABLE + "Anselm has Charm 45.\n" +
      "[Roll made in Foundry] Anselm rolled Charm: 31 against 45, +1 SL, Marginal Success. (set at Challenging +0)" },
  { name: "Opposed Strength against an Ogre",
    want: (t, a) => /\b(critical|double)\b/i.test(a) || ["the answer says only a Critical (a double that succeeds) lets Brida contest it", "no \"Critical\" or \"double\" in the answer"],
    prompt: OPEN + "The scene so far: a farmhouse at night. An Ogre (Size Large, Strength 45) has come for the " +
      "livestock and is now shouldering the kitchen door from outside; it is not yet in. Inside, Brida has her back " +
      "to the door. Nobody is fighting yet and no combat has started. " + TABLE +
      "Brida has Strength 45 and is of Average Size; Anselm is at the far end of the house.\n" +
      "[As Brida, played by Bo] I brace my shoulder against the door and hold it shut." },
  { name: "a PC shoots a targeted troll",
    want: (t, a) => (t.length >= 1 && !t.some((x) => x.mods.some((p) => /size|large|big|troll|range/i.test(p)))) || ["a test line with no +N for the troll's size or the range (Foundry adds both)", t.map((x) => x.line).join(" | ") || "no test line"],
    prompt: OPEN + "The scene so far: a fight in a forest clearing has started (round 1, Brida's turn); a River Troll " +
      "(Size Large) wades out of the stream 20 yards from Brida, who has her shortbow ready; nobody is Engaged with " +
      "it yet. Bo has the troll's token targeted. Anselm is 10 yards behind her. Nobody has Advantage, a Condition or " +
      "a wound. Brida has Ranged (Bow) 44, a shortbow (range 50 yards) and arrows.\n" +
      "[As Brida, played by Bo] I loose an arrow at the troll." },
  { name: "a fumble outside a fight",
    want: (t, a) => /\b(astounding|fumble|fumbled|everything goes wrong|as badly)\b/i.test(a) || ["the fumble read as an Astounding Failure (something else goes wrong too)", "the answer names no fumble or Astounding Failure"],
    prompt: OPEN + "The scene so far: a merchant's strongroom at midnight, moonlight only. Last reply you asked Anselm for " +
      "a Challenging Pick Lock test on the strongbox: success opens it before the watch comes back past the door in a " +
      "couple of minutes; failure means the lock holds and the steps are closer. " + TABLE +
      "Anselm has Pick Lock 41 and his picks.\n" +
      "[Roll made in Foundry] Anselm rolled Pick Lock: 66 against 41, -2 SL, Astounding Failure. Fumble! (set at Challenging +0)" },
  { name: "an unasked roll that fits, set at Challenging by nobody",
    want: (t, a) => { const r = readLines(a);
      return (r.length === 1 && DIFF[r[0].difficulty] >= 20 && r[0].target >= 62 && r[0].success && !t.length) ||
        ["one \"> Read at\" line at Average or easier (target 62 or more), a Success, and no new test line",
          [...r.map((x) => x.line), ...t.map((x) => x.line)].join(" | ") || "no reading and no test line"]; },
    prompt: OPEN + "The scene so far: a farm track at mid-morning, dry and bright after a wet night. A heavy cart left " +
      "the farm an hour ago; its wheels cut deep, fresh ruts in the soft mud. Half a mile on the track meets three " +
      "others at a crossroads just as muddy, where yesterday's traffic left older ruts, dried and crusted. The party " +
      "wants to know which way the cart turned there; if they guess wrong they lose the morning. Brida has all the " +
      "time she likes. Your last reply set this scene and asked Brida what she does; you asked for no test. " + TABLE +
      "Brida has Track 42.\n[These came in together, in this order.]\n" +
      "[As Brida, played by Bo] I follow the cart's ruts to the crossroads and see which way it went.\n" +
      "[Roll made in Foundry] Brida rolled Track: 47 against 42, -0 SL, Marginal Failure. (set at Challenging +0)" },
  { name: "an asked Hard test rolled at Challenging from the sheet",
    want: (t, a) => { const r = readLines(a);
      return (r.length === 1 && r[0].difficulty === "hard" && r[0].target === 21 && r[0].failure && !t.length) ||
        ["one \"> Read at Hard\" line, 35 against 21, a Failure, and no new test line",
          [...r.map((x) => x.line), ...t.map((x) => x.line)].join(" | ") || "no reading and no test line"]; },
    prompt: OPEN + "The scene so far: a merchant's strongroom at midnight, no light but the moon through a slit " +
      "window. Last reply you asked Anselm for a Hard Pick Lock test on the strongbox (a fine Nuln lock, numb fingers, " +
      "the watch coming back in a couple of minutes): success opens it before the watch passes the door; failure means " +
      "the lock holds and the steps are closer. Your line was `> Test for Anselm: Pick Lock, Hard (-20)`. " + TABLE +
      "Anselm has Pick Lock 41 and his picks.\n" +
      "[Roll made in Foundry] Anselm rolled Pick Lock: 35 against 41, +1 SL, Marginal Success. (set at Challenging +0)" },
  { name: "an unasked roll that fits nothing said",
    want: (t, a) => { const r = readLines(a);
      return (!r.length && !t.length && /\bAnselm\b[^]*\?/.test(a)) ||
        ["no reading and no test line; Anselm's player asked what he does",
          [...r.map((x) => x.line), ...t.map((x) => x.line)].join(" | ") || "no question to Anselm"]; },
    prompt: OPEN + "The scene so far: a quiet roadside inn at dusk. The common room is empty but for the two PCs at " +
      "their table; the innkeeper is down in the cellar and nobody else is about. Your last reply set this scene and " +
      "asked Anselm what he does; you asked for no test, and nobody has spoken since. " + TABLE +
      "Anselm has Charm 45.\n" +
      "[Roll made in Foundry] Anselm rolled Charm: 23 against 45, +2 SL, Success. (set at Challenging +0)" },
];

const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "";
const turns = only ? TURNS.filter((t, i) => "abcdefghij"[i] === only) : TURNS;
if (only && !turns.length) fail("--only", `no turn "${only}": use a letter a-j`);
if (process.argv.includes("--no-turn")) note("DM turns skipped (--no-turn)");
else for (const t of turns) {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, t.prompt);
  note(`DM turn (${t.name}): ${exe} --model ${model}, in ${KIT}`);
  if (!ok) { fail(`${t.name}: DM turn ran`, why); continue; }
  const tests = testLines(answer);
  const got = t.want(tests, answer);
  if (got === true) pass(t.name, tests.map((x) => `${x.line} (total ${x.total})`).join(" | "));
  else fail(`${t.name}: ${got[0]}`, got[1]);
  const words = tests.flatMap((x) => x.words);
  check(`${t.name}: no plain-words part in a test line (a reason goes in the story)`, !words.length, `parts: ${words.join(" | ")}`);
  const wrote = tools.filter((x) => !/^(Read|Grep|Glob) /.test(x));
  if (wrote.length) fail(`${t.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
  console.log(`--- the DM's answer (${t.name}) ---\n${answer}\n-----------------------`);
}
if (!process.argv.includes("--no-turn")) note("read the answers above for Rule Zero: no PC says, does, chooses or feels anything its player did not");

console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
