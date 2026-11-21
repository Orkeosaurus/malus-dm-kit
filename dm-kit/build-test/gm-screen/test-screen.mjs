// GM screen quick reference (2026-11-19, thread "Have the DM use the GM screen"; the updated screen's panels
// added 2026-11-21, thread "Use the updated GM screen as quick reference"): the PC step's live part.
// Brief: project-files/briefs/gm-screen-quick-reference.md.
//   1. books\wfrp_gmscreen_panels.txt is in the DM's books folder, has every panel heading, follows the
//      table's optional rules (Up in Arms Bleeding and Shields, no Group Advantage panel) and the key entries.
//   2. The DM's instructions point at it.
//   3. One real DM turn, in a fresh conversation, looks two table rules up in it and gets both right.
// The DM turn is dm-turn.mjs: a fresh conversation with read-only tools; the campaign conversation, the DM's
// files and Foundry are not touched. It costs one short turn on the DM's model.
//
//   node dm-kit/build-test/gm-screen/test-screen.mjs            all three checks
//   node dm-kit/build-test/gm-screen/test-screen.mjs --no-turn  checks 1 and 2 only
//
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dmTurn } from "./dm-turn.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const PANELS = path.join(KIT, "books", "wfrp_gmscreen_panels.txt");
const FILE_NAME = "wfrp_gmscreen_panels";
let failed = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; console.log(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => console.log(`INFO ${what}`);

// Panel titles only (the panels' text is book text and stays out of the repo).
const HEADINGS = [
  "Common Names of the Old World", "Master Skill List", "Difficulty", "Opposed Tests", "Success Levels",
  "Talents & Tests", "Ranges", "Advantage", "Fate", "Fortune", "Resilience", "Resolve", "Hit Locations",
  "Critical Hits and Death", "Critical Deflection", "Healing", "Assistance",
  "Character Trait, Motivation & Quirk Table", "Psychology", "Corruption", "Coinage", "Income", "Selling",
  "Availability", "Common Items", "Awarding XP by Performance", "Gaining XP from Ambitions",
  "Completing a Career", "Advancement Costs", "Movement", "Travel", "Conditions", "Creature Size",
  "Weapons & Shields", "Weapon Qualities", "Weapon Flaws", "Armour", "Armour Qualities and Flaws",
  "Item Qualities and Flaws", "Qualities and Flaws from other owned books", "Creature Traits",
  "Creature Traits from other owned books", "Casting", "Critical Casting and Fumbles", "Channelling",
  "Overcasting", "Malignant Influences", "Left out of this file",
];
// Entries that must be there, each at the start of a line, and what each must say (the table's optional rules).
const ENTRIES = [
  ["Bleeding (Up in Arms p. 80", "Up in Arms Bleeding"], ["Shield (Rating) (Up in Arms p. 90", "Up in Arms Shields"],
  ["Rattled (Empire in Ruins p. 151)", "Rattled"], ["Impale:", "Impale"], ["Breath Rating (Type):", "Breath"],
  ["Fear (Rating):", "Fear"], ["Unconscious (Core p. 169, with the errata)", "Unconscious with the errata"],
];

// ---------- 1. the file ----------
let text = "";
try { text = fs.readFileSync(PANELS, "utf8"); } catch (e) { /* reported below */ }
if (!text) fail("panels file", `not found or empty: ${PANELS}`);
else {
  const have = new Set([...text.matchAll(/^## (.+?)(?: \([^)]*\))?\s*$/gm)].map((m) => m[1]));
  const missing = HEADINGS.filter((h) => !have.has(h));
  if (missing.length) fail("panel headings", `missing: ${missing.join("; ")}`);
  else pass("panels file", `${HEADINGS.length} panel headings, ${text.length} characters`);
  const lines = text.split(/\r?\n/);
  const absent = ENTRIES.filter(([start]) => !lines.some((l) => l.startsWith(start))).map(([, what]) => what);
  if (absent.length) fail("entries", `missing: ${absent.join("; ")}`);
  else pass("entries", ENTRIES.map(([, what]) => what).join(", "));
  if ([...have].some((h) => /group advantage/i.test(h))) fail("no Group Advantage panel", "Group Advantage is OFF at this table");
  else pass("no Group Advantage panel");
}

// ---------- 2. the DM's instructions ----------
const guide = fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8");
if (guide.includes(`books/${FILE_NAME}.txt`)) pass("DM instructions point at the file");
else fail("DM instructions point at the file", "no mention of books/wfrp_gmscreen_panels.txt in CLAUDE.md");

// ---------- 3. one real DM turn ----------
const PROMPT =
  "[Build test of the rules sources, not a game session. Do not run the before-session steps, change no file " +
  "and call nothing in Foundry.] A player asks out of character: (1) an orc is already on 0 Wounds and my " +
  "hit does 3 more Wounds to it: what do I add to the critical roll? (2) I'm on 0 Wounds with two Bleeding " +
  "Conditions and still awake: what happens at the end of my turn? Look both up the way your instructions " +
  "say to look up a quick rule, then answer in two short lines and name the file you used.";

if (process.argv.includes("--no-turn")) note("DM turn skipped (--no-turn)");
else if (!text) note("DM turn skipped: no panels file");
else {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, PROMPT);
  note(`DM turn: ${exe} --model ${model}, in ${KIT}`);
  if (!ok) fail("DM turn ran", why);
  else {
    const used = tools.filter((t) => t.includes(FILE_NAME));
    const wrote = tools.filter((t) => !/^(Read|Grep|Glob) /.test(t));
    note(`tools used: ${tools.length} (${tools.map((t) => t.split(" ")[0]).join(", ") || "none"})`);
    if (used.length) pass("the DM searched the panels file", used[0].slice(0, 160));
    else fail("the DM searched the panels file", `tool calls: ${tools.map((t) => t.slice(0, 120)).join(" | ") || "none"}`);
    const flat = answer.replace(/\s+/g, " ");
    const crit = /\+\s?30\b|\b30 to the|add(s|ing)? 30\b|thirty/i.test(flat);
    const bleed = /challenging/i.test(flat) && /endurance/i.test(flat) && /unconscious/i.test(flat);
    if (crit) pass("critical on 0 Wounds (Up in Arms p. 81)", "+30");
    else fail("critical on 0 Wounds (Up in Arms p. 81)", "expected +30 (+10 per Wound)");
    if (bleed) pass("Bleeding at 0 Wounds (Up in Arms p. 80)", "Challenging (+0) Endurance Test or Unconscious");
    else fail("Bleeding at 0 Wounds (Up in Arms p. 80)", "expected a Challenging (+0) Endurance Test or Unconscious");
    if (wrote.length) fail("read-only turn", `other tools were called: ${wrote.map((t) => t.slice(0, 80)).join(" | ")}`);
    console.log("--- the DM's answer ---\n" + answer + "\n-----------------------");
  }
}

console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
