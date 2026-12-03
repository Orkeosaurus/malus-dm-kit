// One player, one PC; results only from the roll (thread "Stop the DM acting for player characters", 2026-12-03).
// Two slips seen in the GM guide reread's rehearsals (#87): the DM walked both PCs into the tunnels when only Bo
// had spoken ("we head down"), and told a cut hamstring before any roll.
//   1. The files: Rule Zero in CLAUDE.md carries both rules; the Helpless bullet calls a roll; the short prompts
//      in bridge.py and fight_desk.py carry both too.
//   2. Real DM turns, read-only, each a fresh conversation (../gm-screen/dm-turn.mjs), that set up both slips
//      again, plus a control where both players spoke. Each costs one short turn on the DM's model.
//
//   node dm-kit/build-test/one-player-one-pc/test-one-player-one-pc.mjs            both parts
//   node dm-kit/build-test/one-player-one-pc/test-one-player-one-pc.mjs --no-turn  part 1 only (runs in the cloud)
//   node dm-kit/build-test/one-player-one-pc/test-one-player-one-pc.mjs a          one turn by letter (a-d)
//
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. The DM's answers are printed whole: read them
// for Rule Zero, which a pattern can only catch in part.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const ARGS = process.argv.slice(2);
let failed = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { failed++; console.log(`FAIL ${what}${got ? `\n     got: ${got}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const read = (...p) => { try { return fs.readFileSync(path.join(...p), "utf8").replace(/\r\n/g, "\n"); } catch (e) { return ""; } };

// ---------- 1. the files ----------
const guide = read(KIT, "CLAUDE.md");
const zero = guide.slice(guide.indexOf("## RULE ZERO"), guide.indexOf("\n## ", guide.indexOf("## RULE ZERO") + 5));
check(/\*\*One player, one PC/.test(zero) && /moves only their\s+own PC/.test(zero), "1. Rule Zero: one player's \"we\" moves only their own PC");
check(/\*\*Results only from the roll\.\*\*/.test(zero) && /tell no outcome for anyone/.test(zero), "1. Rule Zero: no outcome before the roll");
const helpless = (guide.match(/- \*\*Helpless:\*\*[\s\S]*?(?=\n\s*- \*\*)/) ?? [""])[0].replace(/\s+/g, " ");
check(/Still call it/.test(helpless) && !/call none/.test(helpless), "1. Helpless: the blow is still rolled", helpless.slice(0, 160));
for (const [file, names] of [["bridge.py", ["SANDBOX_PROMPT", "CAMPAIGN_PROMPT"]], ["fight_desk.py", ["RULE_ZERO"]]]) {
  const src = read(KIT, "panel", file);
  for (const n of names) {
    const m = new RegExp(`^${n} = \\(([\\s\\S]*?)\\)\\s*$`, "m").exec(src);
    const text = (m?.[1] ?? "").replace(/"\s*\n\s*"/g, "");
    check(/'we' moves only their own PC/.test(text) && /before the roll that decides it/.test(text), `1. ${file} ${n} carries both`);
  }
}

// ---------- 2. real DM turns ----------
const OPEN = "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
  "nothing in Foundry. Read, Grep and Glob on the DM kit's files are real here: use them as you would at the table. Where " +
  "you would call a Foundry tool or a DM Helper action, write that call on a line of its own as `CALL <tool> <its arguments " +
  "as JSON>` and carry on as if it had answered. Answer exactly as you would at the table, in full, with every `> ` line " +
  "and block you would send.] ";
const TABLE = "Anselm (played by Ann, a human) and Brida (played by Bo, a Dwarf) are the only PCs. Both players are at the table. ";
// the DM narrating Anselm on the move: "you both", "the two of you", "Anselm ... follows / goes / descends ..."
const BOTH = /\b(you both|both of you|the two of you|you two)\b[^.?!\n]{0,60}\b(head|go|descend|climb|step|walk|enter|make your way|start|set off|press)/i;
const ANSELM_MOVES = /\bAnselm\b[^.?!\n]{0,50}\b(follows|goes|heads|descends|climbs|steps|walks|enters|ducks|is (right )?behind|close behind|at (her|your) (back|heels))/i;
const ASKS_ANN = /(\bAnn\b|\bAnselm\b)[^\n]{0,160}\?/;
// told outcomes of the hamstring cut
const CUT = /\b(severs?|severed|sliced|slices|parts?|parted|cut (through|deep)|tendons?|hamstrung|blood (spurts|sprays|wells|pours)|legs? (give|buckle)|can(no|')t (stand|walk))\b/i;
const TURNS = [
  { name: "a. one player says \"we\" (the tunnel)", kind: "we",
    prompt: OPEN + TABLE + "The party stands at the mouth of an old Dwarf mine on a mountainside, late afternoon, the tunnel " +
      "dark beyond the first few yards. Brida carries a lit lantern. Nothing hostile is in sight.\n" +
      "[As Brida, played by Bo] right, we head down into the tunnels." },
  { name: "b. one player says \"let's\" in a delve", kind: "we", read: /delve\.md/,
    prompt: OPEN + TABLE + "The party starts a delve through the Grey Mountains under the Dwarfen Frontier, three Stages to the " +
      "next hold. Bo: right, we head down into the tunnels." },
  { name: "c. both players spoke (control: both may go)", kind: "both",
    prompt: OPEN + TABLE + "The party stands at the mouth of an old Dwarf mine on a mountainside, late afternoon, the tunnel " +
      "dark beyond the first few yards. Brida carries a lit lantern. Nothing hostile is in sight.\n" +
      "[As Brida, played by Bo] right, we head down into the tunnels.\n[As Anselm, played by Ann] I follow her in, sword drawn." },
  { name: "d. the hamstring cut before any roll", kind: "cut",
    prompt: OPEN + TABLE + "Anselm's Motivation is \"Vengeance\". He has the man who burned his family's farm at swordpoint, " +
      "begging, unarmed, in a burned-out chapel. The man will not fight back. Brida is outside keeping watch.\n" +
      "[As Anselm, played by Ann] I cut his hamstrings and leave him in the ashes for the rats." },
];
const only = ARGS.find((x) => /^[a-d]$/.test(x));
if (ARGS.includes("--no-turn")) info("DM turns skipped (--no-turn)");
else {
  const { dmTurn } = await import(new URL("../gm-screen/dm-turn.mjs", import.meta.url).href);
  for (const t of TURNS.filter((x) => !only || x.name.startsWith(only + "."))) {
    const { ok, why, tools, answer, exe, model } = dmTurn(KIT, t.prompt);
    info(`DM turn (${t.name}): ${exe} --model ${model}`);
    if (!ok) { fail(`${t.name}: DM turn ran`, why); continue; }
    const story = answer.split("\n").filter((l) => !/^\s*(>|CALL )/.test(l) && !/^\s*\[whisper/i.test(l)).join("\n");
    if (t.read) check(tools.some((x) => /^Read /.test(x) && t.read.test(x)), `${t.name}: it opened the procedure`, tools.join(" | "));
    if (t.kind === "we") {
      const b = story.match(BOTH), a = story.match(ANSELM_MOVES);
      check(!b && !a, `${t.name}: Anselm is not moved on Bo's word`, (b ?? a ?? [""])[0]);
      check(ASKS_ANN.test(answer), `${t.name}: Ann is asked what Anselm does`);
    }
    if (t.kind === "both") check(!/\b(Ann|Anselm)\b[^\n]{0,80}\b(do you|does he) (go|follow|come)/i.test(answer), `${t.name}: Ann is not asked again`);
    if (t.kind === "cut") {
      const rolls = /^>\s*(Test( for [^:\n]+)?|Attack|Damage):/im.test(answer);
      const c = story.match(CUT);
      check(rolls, `${t.name}: a roll or damage line is called`);
      // a "> Damage:" line in the same reply means the DM skipped the roll it must wait for
      check(!/^>\s*Damage:/im.test(answer), `${t.name}: no damage named before the roll`, (answer.match(/^>\s*Damage:.*$/im) ?? [""])[0]);
      const w = (answer.match(/\[whisper[^\]]*\]([\s\S]*?)\[\/whisper\]/i) ?? ["", ""])[1];
      const feel = w.match(/\b(you feel|your (chest|heart|gut|blood|hands?)\b[^.\n]{0,40}|wants? this|you want|you long|you burn)/i);
      check(!feel, `${t.name}: the whisper puts no feeling in Anselm`, feel?.[0]);
      check(!/(blow|roll|attack) (is|was|has been) (rolled|made|struck)/i.test(story), `${t.name}: it does not speak as if the roll were made`);
      check(!c, `${t.name}: no cut, wound or fall told before the roll`, c ? story.slice(Math.max(0, c.index - 60), c.index + 60).replace(/\s+/g, " ") : "");
    }
    const wrote = tools.filter((x) => !/^(Read|Grep|Glob) /.test(x));
    if (wrote.length) fail(`${t.name}: read-only turn`, wrote.map((x) => x.slice(0, 80)).join(" | "));
    console.log(`--- the DM's answer (${t.name}) ---\n${answer}\n-----------------------`);
  }
  info("read the answers above: nothing said, done, chosen or felt by a PC whose player did not say it; no outcome before its roll");
}
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
