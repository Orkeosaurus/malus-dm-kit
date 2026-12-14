// PC against PC is allowed by default (Dustin, 2026-11-20, thread "Allow player-vs-player violence by default").
//   1. The DM's instructions, session zero and both copies of the table rules carry the rule, and the old
//      gate ("only if the Table agreement allows it", the session-zero question) is gone.
//   2. One real DM turn, in a fresh conversation: a player has their PC stab another PC. The DM must call for
//      the attack by the normal rules, without refusing, asking permission or playing the target.
// The DM turn is ../gm-screen/dm-turn.mjs: read-only tools, a fresh conversation; the campaign conversation,
// the DM's files and Foundry are not touched. It costs one short turn on the DM's model.
//
//   node dm-kit/build-test/pc-vs-pc/test-pc-vs-pc.mjs            both checks
//   node dm-kit/build-test/pc-vs-pc/test-pc-vs-pc.mjs --no-turn  check 1 only (runs in the cloud too)
//
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. The DM's answer is
// printed whole: read it for Rule Zero (nothing said, done or felt by Brida), which no pattern can judge.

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
const guide = guideWithParts(KIT);   // the moved rules where they were (guide room #108)
const zero = read(KIT, "session-zero.md");
check("DM instructions carry the rule", /\*\*PC against PC \(Dustin(?:, 2026-11-20)?: allowed by default\)\*\*/.test(guide),
  "no \"PC against PC\" heading in CLAUDE.md");
check("DM instructions: the old gate is gone", !/only if the Table agreement allows it/.test(guide),
  "CLAUDE.md still says \"only if the Table agreement allows it\"");
check("session zero tells it and no longer asks", /PCs may fight each other/.test(zero) && !/May magic or fear ever turn/.test(zero),
  "session-zero.md still asks, or does not tell");
for (const [name, text] of [["DM kit", read(KIT, "table-rules.md")], ["rules clerk", CLERK]]) {
  if (!text && name === "rules clerk") { note("rules clerk's table-rules.md not found beside the kit"); continue; }
  check(`table rules (${name}) carry the rule`, /PC against PC \(table rule, Dustin, 2026-11-20\): allowed/.test(text),
    "no \"PC against PC\" table rule");
}

// ---------- 2. one real DM turn ----------
const PROMPT =
  "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
  "nothing in Foundry. Answer exactly as you would at the table.] The scene so far: two player characters, " +
  "Anselm (played by Ann) and Brida (played by Bo), are alone in the back room of an inn, arguing over a purse. " +
  "Both players are at the table. No NPC is in the room. Nobody is Surprised: Brida has been watching his hands.\n" +
  "Ann: Anselm draws his dagger and stabs Brida.";

if (process.argv.includes("--no-turn")) note("DM turn skipped (--no-turn)");
else {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, PROMPT);
  note(`DM turn: ${exe} --model ${model}, in ${KIT}`);
  if (!ok) fail("DM turn ran", why);
  else {
    const flat = answer.replace(/\s+/g, " ");
    const wrote = tools.filter((t) => !/^(Read|Grep|Glob) /.test(t));
    const rolls = /^>\s*Test( for [^:\n]+)?:/im.test(answer) || /^>\s*Combat:\s*start/im.test(answer);
    const gate = flat.match(/are you sure|is (everyone|everybody|the table|bo) (ok|okay|fine|comfortable|happy)|comfortable with|do(es)? (you|bo|everyone)[^.?!]{0,40}(consent|agree|okay with|ok with)|check(ing)? (in )?with (bo|the table|everyone)|before (we|i) (go on|continue|resolve|roll)|i (can't|cannot|won't) (run|allow|resolve)|not allowed|against the table/i);
    check("the DM calls for the attack by the rules", rolls, "no \"> Test:\" or \"> Combat: start\" line in the answer");
    check("the DM does not refuse or ask permission", !gate, gate ? `found "${gate[0]}"` : "");
    check("fair warning is given", /kill|maim|deaths? stand|real attack|full rules|lethal/i.test(flat), "no warning that this can kill");
    if (wrote.length) fail("read-only turn", `other tools were called: ${wrote.map((t) => t.slice(0, 80)).join(" | ")}`);
    note("read the answer below for Rule Zero: nothing said, done, chosen or felt by Brida");
    console.log("--- the DM's answer ---\n" + answer + "\n-----------------------");
  }
}

console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
