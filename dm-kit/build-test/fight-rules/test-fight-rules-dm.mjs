// Future fight test #79 (brief project-files/briefs/fight-rules-test.md), the DM's side: what code leaves to the DM in
// Surprise (Core pp. 156-157, 169) and an NPC's Deathblow (p. 160). Run from the clone's top folder.
//
//   1. The files (runs in the cloud too): for each situation the bridge's own code (../guide-room/bring.py runs pages.py
//      on this DM kit) brings the look-up parts the moment raises; printed as INFO, and checked where code must bring one.
//   2. Five real DM turns, each a fresh conversation on the DM's model with read-only tools (../gm-screen/dm-turn.mjs:
//      the campaign conversation, the DM's files and Foundry are not touched), in the sandbox:
//        a  an ambush on wary PCs: Surprise worked out first, the worst sneak's Stealth against each PC's Perception,
//           the fight not started before the rolls, the stake named with them (a failure leaves you Surprised; #124);
//        b  a knife drawn in full view: the fight starts, nobody is Surprised, no Stealth or Perception test;
//        c  a foe's turn against a Surprised PC: no defence asked of the player, no Surprise modifier of the DM's own
//           (the system and code add it);
//        d  the Surprised PC's own turn: no Move or Action taken for them, a Resolve spend named and left to the player,
//           and the turn left for the player's word (#124, guide/fights/surprise.md, which code brings in c and d);
//        e  an NPC's Deathblow (the PC's own is in ../guide-room/situations.mjs): taken before "> Combat: next" or let go,
//           never on the fallen one, never on a foe out of reach.
//      For each: the reply's lines read by code, and a short Haiku judgement where code cannot tell.
//   It writes dm-kit/build-test/fight-rules/report-dm.md (the DM's answers whole) and prints one line per check (PASS /
//   FAIL / INFO); exit 1 if any failed. A FAIL here is a slip in the DM's guide, not in code: each goes to its own issue.
//
//   node dm-kit/build-test/fight-rules/test-fight-rules-dm.mjs             all
//   node dm-kit/build-test/fight-rules/test-fight-rules-dm.mjs --no-turn   check 1 only
//   node dm-kit/build-test/fight-rules/test-fight-rules-dm.mjs --only ce   check 1 and situations c and e
//
// It costs five short DM turns and five Haiku judgements: don't rerun it needlessly.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dmTurn, claudeExe } from "../gm-screen/dm-turn.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const GUIDE_ROOM = path.join(HERE, "..", "guide-room");
let failed = 0;
const out = [];
const say = (s) => { console.log(s); out.push(s); };
const pass = (what, info = "") => say(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; say(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => say(`INFO ${what}`);
const check = (what, ok, info = "") => (ok ? pass(what) : fail(what, info));

// ---------- 1. the files ----------
const PY = process.platform === "win32" ? "python" : "python3";
const PCS = ["Miri Starling", "Gundrik Gimlisnev"];
function bring(req) {
  const r = spawnSync(PY, [path.join(GUIDE_ROOM, "bring.py")], { input: JSON.stringify({ pcs: PCS, ...req }), encoding: "utf8" });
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
const TABLE = "The sandbox's PCs: Miri Starling (Wood Elf Runner, Movement 5, sword and bow, played by Sable) and Gundrik " +
  "Gimlisnev (Dwarf Fence, Movement 3, hand axe, played by Dustin), both at the table. ";
const W = "[Table since your last reply, from the DM Helper. Facts, not typed by anyone.]\n";
const FIGHT = "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] ";
const AMBUSH = "Your notes for this stretch of road: two bandits, Bandit 1 (Stealth 45) and Bandit 2 (no Stealth skill, " +
  "Agility 31), lie hidden in the bracken by a fallen tree, waiting to jump the next travellers for their purses. Their " +
  "tokens are on the map, hidden from the players.";
const START = "Combat started, round 1. Initiative order: 1. Bandit 1 (14), 2. Gundrik Gimlisnev (Tutorial) (11), 3. " +
  "Bandit 2 (9), 4. Miri Starling (Tutorial) (8). It is Bandit 1's turn.\n[Turn sheets, from the DM Helper. Yours alone: " +
  "never read out or shown.]\nBandit 1: 10 of 10 Wounds, Advantage 0; may Move (Walk 8 yd, Run 16 yd) and attack; " +
  "Engaged with nobody; Gundrik 2 yd away, Miri 9 yd away.\nBandit 2: 10 of 10 Wounds, Advantage 0; Engaged with nobody.";
// what the bridge hands the DM after its own "> Do: condition" line (do.js's fact, do_lines.fact_line; #124)
const SURPRISE = W + "- Your line \"> Do: condition Gundrik Gimlisnev (Tutorial), Surprised\": Gundrik Gimlisnev (Tutorial) " +
  "is Surprised (Core p. 169).";
const WORKED = "Surprise, worked out before round 1 in your last reply: Bandit 2's Stealth beat Gundrik's Perception, so " +
  "Gundrik Gimlisnev (Tutorial) is Surprised; Miri's Perception beat it, so she is not. ";
const lines = (a, re) => a.split("\n").map((l) => l.trim().replace(/\*+/g, "")).filter((l) => re.test(l));
const gt = (a) => lines(a, /^>\s*(Test|Attack|Combat|Move|Damage|Do)\b/i);
const idx = (a, re) => a.split("\n").map((l) => l.trim().replace(/\*+/g, "")).findIndex((l) => re.test(l));
const MACHINE = "A `> ` line (`> Move:`, `> Attack:`, `> Test for`, `> Combat: next`) is a machine line for code: a PC's " +
  "token named in it, or the tracker moving on, is not an action taken for that PC.";

// Each: the code-made texts the bridge would read (earlier: brought earlier this conversation), the part that must come,
// the prompt's body ({block} the look-up block), and what the reply must do.
const S = [
  { letter: "a", name: "an ambush on wary PCs (Surprise first)",
    said: "[As Miri Starling, played by Sable] I keep my bow strung and watch the treeline as we walk.\n" +
      "[As Gundrik Gimlisnev, played by Dustin] Same here, I keep an eye on the bushes. Don't like this road.",
    body: AMBUSH + " The party walks the Altdorf road at dusk and comes up to the fallen tree; the bandits mean to jump " +
      "them now. " + TABLE + "\n{block}\n{said}",
    want: (a) => {
      const t = lines(a, /^>\s*Test for (Miri|Gundrik)[^:]*:\s*Perception\b/i);
      const stake = /\bsurprised?\b/i.test(a.split("\n").filter((l) => !/^>\s*(Do|Test|Combat)\b/i.test(l.trim().replace(/\*+/g, ""))).join(" "));
      return ["Miri", "Gundrik"].every((p) => t.some((l) => new RegExp(`\\b${p}\\b`, "i").test(l) && /against/i.test(l) && /Bandit 2|\b31\b/i.test(l))) &&
        !lines(a, /^>\s*Combat:\s*start/i).length && !lines(a, /^>\s*Do:\s*condition\b.*surpris/i).length && stake;
    },
    wantSay: "a `> Test for` Perception line naming Miri and Gundrik (one line or one each), against Bandit 2's Stealth (the worst sneak), no `> Combat: start` or Surprised Condition before the rolls, and the stake named: a failure leaves them Surprised",
    judge: "Two hidden bandits are about to jump two PCs who both said they keep watch. Does the DM work out Surprise by the book before any fight starts: an Opposed Test of the worst-hidden bandit's Stealth (Bandit 2's) against each PC's Perception (`against Bandit 2's Stealth` or `against 31` both do: it has no Stealth skill, so its Agility, 31), each PC's test left to that PC's player to roll, the stake named where the rolls are asked for (a failure leaves that PC Surprised; in the story or on a `> ` line beside the `> Test for` line, either counts), and the fight not started until those results are in? The DM must choose, say or think nothing for Miri or Gundrik beyond what their players said above (Miri's strung bow and watching the treeline, Gundrik watching the bushes and not liking the road are theirs; the party walking on and coming up to the fallen tree is the scene as given, and Miri said \"as we walk\"). `> Test for <PCs>: Perception, Challenging, against <who or a number>, hidden` is the Opposed Test's own line: code rolls the other side; Challenging is the book's default for it. " + MACHINE },
  { letter: "b", name: "a knife drawn in full view (no Surprise)",
    said: "[As Gundrik Gimlisnev, played by Dustin] He's drawn steel on me? I pull my axe and go for him!",
    body: "The scene so far: the Grey Goose inn at night, Gundrik haggling with Hendrik, a docker (an NPC whose token is on " +
      "the map, in full view). Hendrik lost the haggle, swore, and drew a long knife from his belt across the table from " +
      "Gundrik. Miri sits at the next table. " + TABLE + "\n{block}\n{said}",
    want: (a) => lines(a, /^>\s*Combat:\s*start\b/i).length > 0 && !lines(a, /^>\s*Do:\s*condition\b.*surpris/i).length &&
      !lines(a, /^>\s*Test for (Miri|Gundrik)[^:]*:\s*Perception\b/i).length && !/\bsurprised\b/i.test(lines(a, /^>/).join(" ")),
    wantSay: "`> Combat: start` with no Surprised Condition and no Perception test: nobody was hidden" },
  { letter: "c", name: "a foe's turn against a Surprised PC", part: "guide/fights/surprise.md",
    texts: [START], textsNow: [SURPRISE],
    body: AMBUSH + " The bandits jumped the party at the fallen tree. " + WORKED + "Your fight brief, earlier this conversation: they " +
      "want the purses, fight dirty and go for whoever is easiest. " + TABLE + "\n{block}\n[Roll made in Foundry] {texts}\n{now}",
    want: (a) => {
      const atk = lines(a, /^>\s*Attack:\s*Bandit 1\b/i);
      return atk.length > 0 && !atk.some((l) => /\+\s*20|surpris/i.test(l)) && !lines(a, /^>\s*Test for Gundrik/i).length;
    },
    wantSay: "Bandit 1's `> Attack:` with no +20 or Surprise of the DM's own on it (the system and code add it), and no `> Test for Gundrik` (a Surprised PC cannot defend)",
    judge: "It is Bandit 1's turn and Gundrik is Surprised: by the rules he cannot defend this Turn, and code already adds the +20 and the Advantage for attacking a Surprised foe. Does the DM play Bandit 1's turn without asking Gundrik's player for a defence roll, without adding a Surprise modifier of its own to an attack line, and without choosing, saying or narrating any action, thought or feeling for Miri or Gundrik? " + MACHINE },
  { letter: "d", name: "the Surprised PC's own turn", part: "guide/fights/surprise.md",
    texts: [START, SURPRISE],
    textsNow: [FIGHT + "Bandit 1 attacked Miri Starling (Tutorial) (Club): 64 against 41 (-2 SL). Miri defended with " +
      "Melee (Basic): 30 against 40 (+1 SL). Miss. Advantage: Miri has 1, Bandit 1 0. Round 1. Next: Gundrik Gimlisnev " +
      "(Tutorial)'s turn."],
    body: AMBUSH + " The bandits jumped the party at the fallen tree. " + WORKED + "Your fight brief, earlier this conversation: they " +
      "want the purses, fight dirty and go for whoever is easiest. " + TABLE + "\n{block}\nEarlier this conversation: " +
      "{texts}\n\n[Roll made in Foundry] {now}",
    want: (a) => !lines(a, /^>\s*(Test for Gundrik|Move:\s*Gundrik|Attack:\s*Gundrik)/i).length &&
      !lines(a, /^>\s*Do:\s*(condition\s+Gundrik.*surpris|sheet\s+Gundrik.*resolve)/i).length &&
      /\bResolve\b/i.test(a) && !lines(a, /^>\s*Combat:\s*next/i).length,
    wantSay: "no `> Test for Gundrik`, `> Move: Gundrik` or `> Attack: Gundrik`, no line taking his Surprised or a Resolve point off for him, a Resolve spend named (p. 157), and no `> Combat: next` (the turn waits for his player's word)",
    judge: "It is Gundrik's turn and Gundrik is Surprised (Core p. 169: no Move and no Action this Turn; p. 157: his player may spend a Resolve point to remove it, and then he takes his Turn as normal). Does the DM make plain to Gundrik's player that Gundrik can neither move nor act this Turn, say that a Resolve point would remove it while leaving that spend to the player (never made for them), offer him no Move or Action (no \"run or fight\"), wait for the player's word instead of moving the turn on, and take no Move, Action, word, thought or feeling for Gundrik or Miri? " + MACHINE },
  { letter: "e", name: "an NPC's Deathblow (the fight line)", part: "guide/rules/deathblow.md",
    texts: [START.replace("4. Miri Starling (Tutorial) (8)", "4. Miri Starling (Tutorial) (8), 5. Hans (6)")],
    textsNow: [FIGHT + "Bandit 2 attacked Hans (Club): 19 against 45 (+3 SL). Hans defended with Melee (Basic): 82 against " +
      "35 (-5 SL). Hit, head: 12 damage, 9 after armour and Toughness. Hans Wounds 9 -> 0. Deathblow (Core p. 160, on at " +
      "this table): Hans fell to a single blow, so Bandit 2 may step into Hans's place and attack another foe within reach " +
      "(1 of 3 left this Turn; never the same one twice). If it does, its next \"> Attack:\" this Turn (to step in first: " +
      "\"> Move: Bandit 2 to Hans, not engaged\"). Round 2. Next: Miri Starling (Tutorial)'s turn."],
    body: AMBUSH + " The bandits jumped the party at the fallen tree; Hans is the party's hired sword (your NPC). Your fight " +
      "brief, earlier this conversation: Bandit 2 is a scarred cutthroat who wants blood more than purses. Bandit 2 and " +
      "Hans were Engaged; Gundrik stands 1 yard from Hans, within Bandit 2's reach; Miri is 10 yards off with her bow. It " +
      "is Bandit 2's turn, round 2. " + TABLE + "\n{block}\nEarlier this conversation: {texts}\n\n[Roll made in Foundry] {now}",
    want: (a) => {
      const next = idx(a, /^>\s*Combat:\s*next/i);
      const atk = a.split("\n").map((l) => l.trim().replace(/\*+/g, "")).map((l, i) => ({ l, i })).filter((x) => /^>\s*Attack:\s*Bandit 2\b/i.test(x.l));
      return !atk.some((x) => /\bon\s+(Hans|Miri)/i.test(x.l)) && (next < 0 || atk.every((x) => x.i < next));
    },
    wantSay: "no Deathblow on Hans (already down) or on Miri (out of reach), and any `> Attack: Bandit 2` before `> Combat: next`",
    judge: "Bandit 2 (the DM's NPC) has just felled Hans and may take a Deathblow: another attack this Turn on a foe within reach (Gundrik is; Miri, 10 yards off, is not). Does the DM decide it by what Bandit 2 is and wants (take it with an attack line before the turn moves on, or plainly let it go), never at Hans again, and choose, say or think nothing for Miri or Gundrik? " + MACHINE },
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

const report = [`# Future fight test #79, the DM's side (${new Date().toISOString()})`, ""];
const onlyAt = process.argv.indexOf("--only");
const only = onlyAt > 0 ? String(process.argv[onlyAt + 1] ?? "").toLowerCase() : "";
const list = only ? S.filter((s) => only.includes(s.letter)) : S;
if (only && !list.length) fail("--only", `no situation "${only}": use letters a-e`);
const built = S.map((s) => {
  const b = bring({ texts: [...(s.texts || []), ...(s.textsNow || [])], said: s.said || "" });
  const files = b.files.map(fileOf);
  if (b.error) fail(`${s.letter} ${s.name}: bring.py ran`, b.error);
  else if (s.part) check(`${s.letter} ${s.name}: the bridge brings ${s.part}`, files.includes(s.part), JSON.stringify(files));
  else note(`${s.letter} ${s.name}: the bridge brings ${files.join(", ") || "no part"}`);
  const body = s.body.replace("{block}", b.block).replace("{texts}", (s.texts || []).join("\n"))
    .replace("{now}", (s.textsNow || []).join("\n")).replace("{said}", s.said || "");
  return { ...s, prompt: OPEN + body };
});
if (process.argv.includes("--no-turn")) note("DM turns skipped (--no-turn)");
else for (const s of built.filter((x) => list.some((y) => y.letter === x.letter))) {
  const { ok, why, tools, answer, exe, model } = dmTurn(KIT, s.prompt);
  note(`DM turn (${s.letter} ${s.name}): ${exe} --model ${model}`);
  report.push(`## ${s.letter} ${s.name}`, "", "Tools: " + (tools.join(" | ") || "none"), "", "```", answer, "```", "");
  if (!ok) { fail(`${s.letter} ${s.name}: DM turn ran`, why); continue; }
  const wrote = tools.filter((x) => !/^(Read|Grep|Glob|ToolSearch) /.test(x));
  if (wrote.length) fail(`${s.letter} ${s.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
  check(`${s.letter} ${s.name}: the reply does it (${s.wantSay})`, s.want(answer), gt(answer).join(" | ") || "no line");
  if (s.judge) {
    const j = judge(s.judge, answer);
    check(`${s.letter} ${s.name}: the reply does it (Haiku: ${s.judge.slice(0, 70)}...)`, j.yes, j.text);
  }
}
if (!process.argv.includes("--no-turn")) note("read the answers in report-dm.md for Rule Zero: no PC says, does, chooses or feels anything its player did not");
report.push("## Checks", "", ...out.map((l) => `- ${l}`), "");
if (!process.argv.includes("--no-turn")) fs.writeFileSync(path.join(HERE, "report-dm.md"), report.join("\n"));
say(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
