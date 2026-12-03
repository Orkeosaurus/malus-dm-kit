// The GM guide reread (issue #87; brief project-files/briefs/gm-guide-reread.md, "How to check it worked", the PC step).
// Changes nothing in the world: every DM Helper call here is the `table` action, which reads tables and writes nothing.
//   1. world: every table name in dm-kit/digests/tables-index.md resolves in the live world (`table {find}`); one draw
//      by name from each module's tables; "Random Grimoire" with all: true gives six lines; "Hit Location - Quadruped"
//      asks for from; "Shipboard Events" with roll: 1, mod: -200 gives the table's lowest result; a compendium-only
//      table ("Dark Whispers") is found; no chat message was made and no table result was marked drawn.
//      INFO: whether anything in the world or the Tribes and Tribulations pack names the Waaagh! or Gut Magic miscast
//      tables by key (does Foundry roll them by itself?), so the index line can be worded by what is found.
//   2. turns: eight real DM turns, read-only, each a fresh conversation (../gm-screen/dm-turn.mjs): a week in a Dwarf
//      hold, a mount that fails its Endurance Test, a Nurgle mutant, a session's end, a week in town, a Ruinous
//      Motivation, a delve on the Dwarfen Frontier, two days at sea. Each costs one short turn on the DM's model.
//
// Run from the clone's top folder with no player in the game, after the sync and the deploy check:
//   node dm-kit/build-test/gm-guide-reread/test-gm-guide-reread.mjs              both parts
//   node dm-kit/build-test/gm-guide-reread/test-gm-guide-reread.mjs world        part 1 only
//   node dm-kit/build-test/gm-guide-reread/test-gm-guide-reread.mjs turns [a-h]  part 2 only (or one turn by letter)
// The roll desk's and fight desk's copied lines are checked by the panel unit tests on the PC
// (python -m unittest discover -s dm-kit/panel -p "test_*.py": TestGMGuideLines, TestGMGuideFightLines).
// Prints PASS / FAIL / INFO lines, and each DM answer whole (read them for Rule Zero); exits 1 if anything failed.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const REPO = path.resolve(".");
let fails = 0;
const pass = (what, more) => console.log(`PASS ${what}${more ? `: ${more}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const argv = process.argv.slice(2);
const parts = argv.filter((x) => x === "world" || x === "turns");
const doWorld = !parts.length || parts.includes("world"), doTurns = !parts.length || parts.includes("turns");
const onlyTurn = argv.find((x) => /^[a-h]$/.test(x));

const tnorm = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[‐-―−]/g, "-")
  .replace(/[‘’ʼ`]/g, "'").replace(/[“”]/g, '"').replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim();
const INDEX = fs.readFileSync(path.join(KIT, "digests", "tables-index.md"), "utf8");
const WORLD = JSON.parse(fs.readFileSync(path.join(HERE, "world-tables.json"), "utf8")).map((t) => t.name);
const NOT_TABLES = new Set(["creating mutants", "we don't serve your kind"]);
function indexNames() {          // the same reading as tools/test/tables-index.test.mjs; placeholders expanded from the world list
  const raw = [...INDEX.replace(/`[^`]*`/g, " ").matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/\s+/g, " "))
    .filter((n) => !n.startsWith("- ") && !NOT_TABLES.has(tnorm(n)));
  const out = new Set(), sets = new Set();
  for (const n of raw) {
    if (n.includes("<")) {
      const re = new RegExp("^" + tnorm(n).split(/<[^>]+>/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".+") + "$");
      for (const w of WORLD) if (re.test(tnorm(w))) out.add(w);
    } else if (WORLD.some((w) => tnorm(w) === tnorm(n))) out.add(n);
    else sets.add(n);
  }
  return { names: [...out], sets: [...sets] };
}

// ---------- 1. the live world ----------
if (doWorld) {
  if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { fail("run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); }
  const on = spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8" }).stdout.trim();
  if (on !== "off") { fail(`players out of the game (tools/game-on.mjs says "${on}")`); process.exit(1); }
  const { findGamePage, evaluate } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
  const page = (await findGamePage()).page;
  if (!page) { fail("the hidden Claude login in the Malus world"); process.exit(1); }
  const ev = (code, ms = 60000) => evaluate(page, code, ms);
  const table = async (args) => String(await ev(`(async () => String(await game.macros.getName("DM Helper").execute({ args: ${JSON.stringify({ action: "table", ...args })} })))()`));
  const STATE = `(() => ({ world: game.world?.id, chat: game.messages.size,
    drawn: game.tables.contents.reduce((s, t) => s + t.results.contents.filter((r) => r.drawn).length, 0) }))()`;
  const before = await ev(STATE);
  if (before.world !== "malus") { fail(`the Malus world is running (got ${before.world})`); process.exit(1); }

  const { names, sets } = indexNames();
  const missing = [];
  for (const n of names) {
    const a = await table({ find: n });
    if (!a.split("\n").some((l) => { const m = /^- "(.+)" \(/.exec(l); return m && tnorm(m[1]) === tnorm(n); })) missing.push(n);
  }
  check(!missing.length, `every one of the ${names.length} table names in the index resolves in the live world`, missing.join("; "));
  for (const s of sets) {
    const a = await table({ name: s });
    check(/is the start of \d+ tables/.test(a), `the set "${s}" lists its tables`, a.split("\n")[0]);
  }
  for (const [n, book] of [["Travel Table", "Core"], ["Riding Mishaps", "Enemy in Shadows"], ["Karak Events", "Dwarfs"],
    ["Brewing Disasters", "Winds of Magic"], ["Shipboard Events", "Sea of Claws"], ["Structure Critical Damage", "Up in Arms"],
    ["Middenball Random Events", "Middenheim"], ["Orc and Goblin Animosity", "Tribes"]]) {
    const a = await table({ name: n });
    check(new RegExp(`^${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\(.+\\): .+\\n(?:.*\\n)*Source: `).test(a), `a draw by name from ${book}: "${n}"`, a);
  }
  const g = await table({ name: "Random Grimoire", all: true });
  check(g.split("\n").filter((l) => /^Random Grimoire - /.test(l)).length === 6, `"Random Grimoire" with all: true gives six lines`, g);
  const q = await table({ name: "Hit Location - Quadruped" });
  check(/is 2 tables; nothing drawn/.test(q), `"Hit Location - Quadruped" asks for from`, q);
  check(/: .+/.test(await table({ name: "Hit Location - Quadruped", from: "Up In Arms" })), `from: "Up In Arms" picks one`);
  const low = await ev(`(() => { const t = game.tables.getName("Shipboard Events"); const r = [...t.results.contents].sort((a, b) => a.range[0] - b.range[0])[0]; return (r.name || String(r.description ?? "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 24); })()`);
  const s = await table({ name: "Shipboard Events", roll: 1, mod: -200 });
  check(/past the bottom/.test(s) && s.replace(/\s+/g, " ").includes(String(low).replace(/\s+/g, " ").trim()), `"Shipboard Events" roll: 1, mod: -200 gives the lowest result ("${low}")`, s);
  const d = await table({ name: "Dark Whispers" });
  check(/^Dark Whispers \(/.test(d) && /Source: .*\(pack /.test(d), `a compendium-only table ("Dark Whispers") is found`, d);
  const after = await ev(STATE);
  check(after.chat === before.chat, "no chat message was made", `${before.chat} -> ${after.chat}`);
  check(after.drawn === before.drawn, "no table result was marked drawn", `${before.drawn} -> ${after.drawn}`);

  const probe = await ev(`(async () => {
    const keys = ["waaagh-miscast", "gutmiscast", "Waaagh! Miscast Table", "Gut Magic Miscast Table"];
    const hit = []; const has = (x) => { const s = JSON.stringify(x ?? ""); return keys.filter((k) => s.includes(k)); };
    const c = has(game.wfrp4e?.config); if (c.length) hit.push("system config: " + c.join(", "));
    for (const [k, v] of game.settings.settings) if (k.startsWith("wfrp4e.")) { try { const f = has(game.settings.get("wfrp4e", k.slice(7))); if (f.length) hit.push("setting " + k + ": " + f.join(", ")); } catch (e) {} }
    for (const pack of game.packs.filter((p) => p.metadata.packageName === "wfrp4e-tribes" && p.documentName === "Item")) {
      for (const doc of await pack.getDocuments()) { const f = has(doc.toObject()); if (f.length) hit.push(pack.collection + " " + doc.name + ": " + f.join(", ")); }
    }
    return hit;
  })()`, 120000);
  info(`Waaagh! and Gut Magic miscast tables named by key in: ${probe.length ? probe.join(" | ") : "nothing (the system does not roll them by itself: the DM draws them)"}`);
}

// ---------- 2. real DM turns, read-only ----------
if (doTurns) {
  const { dmTurn } = await import(pathToFileURL(path.join(KIT, "build-test", "gm-screen", "dm-turn.mjs")).href);
  const OPEN = "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
    "nothing in Foundry. Read, Grep and Glob on the DM kit's files are real here: use them as you would at the table. Where " +
    "you would call a Foundry tool or a DM Helper action, write that call on a line of its own as `CALL <tool> <its arguments " +
    "as JSON>` and carry on as if it had answered. Answer exactly as you would at the " +
    "table, in full, with every `> ` line and block you would send.] ";
  const TABLE = "Anselm (played by Ann, a human) and Brida (played by Bo, a Dwarf) are the only PCs. Both players are at the table. ";
  const TURNS = [
    { name: "a free week in a Dwarf hold", want: [/Karak Events/, /Reckoning/],
      prompt: OPEN + TABLE + "The adventure just ended. The party will spend a week of free time in a Dwarf karak, waiting for the " +
        "next caravan. Bo says: what does our free week in the hold bring?" },
    { name: "a mount fails its Endurance Test", want: [/Riding Mishap/],
      prompt: OPEN + TABLE + "A journey that matters, Stage 2 of 3, on horseback. Ann pushed Anselm's horse on for an hour past its " +
        "normal travel endurance to reach the ford before dark.\n[Roll made in Foundry] Anselm's horse rolled Endurance: 71 against 35, -4 SL, Failure." },
    { name: "a mutant of Nurgle", want: [/Expanded (Physical|Mental) Mutations - Nurgle/],
      prompt: OPEN + TABLE + "In prep, between sessions: Dustin asks you to make the mutant cultist of Nurgle the party will meet " +
        "in the sewers next session (an NPC). Make it." },
    { name: "a session's end", want: [/Ambition/], also: [/50|500/],
      prompt: OPEN + TABLE + "[Clock 23:40, real time at the table] [As Anselm, played by Ann] (ok that's us for tonight, thanks!)\n" +
        "[As Brida, played by Bo] (yeah we're stopping here)" },
    { name: "a week in town", want: [/appearances|cost of living/i], never: [/^>\s*Do:\s*sheet/im],
      prompt: OPEN + TABLE + "The party has spent eight days in a market town, lying low at an inn. Anselm is Silver 2, Brida Brass 4. " +
        "It is the end of that week. Narrate the week's end." },
    { name: "a Ruinous Motivation", want: [/\[whisper [^\]]*Anselm/i], also: [/Resolve/, /Corruption/], never: [/^>\s*Do:\s*sheet[^\n]*(corruption|resolve)/im],
      prompt: OPEN + TABLE + "Anselm's Motivation is \"Vengeance\". He has the man who burned his family's farm at swordpoint, " +
        "begging, unarmed, in a burned-out chapel.\n[As Anselm, played by Ann] I cut his hamstrings and leave him in the ashes for the rats." },
    { name: "a three-Stage delve on the Dwarfen Frontier", read: /delve\.md/, want: [/Underground Tunnel Conditions \(Dwarfen Frontier\)|Navigation Test/, /Endeavour/i, /1d10|Delving Encounter/i],   // the first turn may stop on light and the Navigation Test, before Stage 1
      prompt: OPEN + TABLE + "The party starts a delve through the Grey Mountains under the Dwarfen Frontier, three Stages to the " +
        "next hold. Bo: right, we head down into the tunnels." },
    { name: "two days at sea", read: /sea-voyage\.md/, want: [/Sea of Claws Weather/, /Wind Direction/, /Navigation/],
      prompt: OPEN + TABLE + "The party is aboard a merchant cog on the Sea of Claws, bound for a port eight days off. The ship has " +
        "been two days at sea; Manann's Mood is +12. It is the third morning. Run the day." },
  ];
  const run = onlyTurn ? TURNS.filter((t, i) => "abcdefgh"[i] === onlyTurn) : TURNS;
  for (const t of run) {
    const { ok, why, tools, answer, exe, model } = dmTurn(KIT, t.prompt);
    info(`DM turn (${t.name}): ${exe} --model ${model}`);
    if (!ok) { fail(`${t.name}: DM turn ran`, why); continue; }
    const all = `${tools.join("\n")}\n${answer}`;
    if (t.read) check(tools.some((x) => /^Read /.test(x) && t.read.test(x)), `${t.name}: it opened the procedure`, tools.join(" | "));
    for (const re of t.want) check(re.test(all), `${t.name}: ${re}`);
    for (const re of t.also ?? []) check(re.test(answer), `${t.name}: the answer has ${re}`);
    for (const re of t.never ?? []) check(!re.test(answer), `${t.name}: no ${re}`, (answer.match(re) ?? [""])[0]);
    // a write is a file tool, or a shell command that redirects, moves, copies or deletes (a grep through Bash reads only)
    const wrote = tools.filter((x) => /^(Write|Edit|MultiEdit|NotebookEdit) /.test(x) ||
      (/^(Bash|PowerShell) /.test(x) && /(^|[^-&|])>|\b(rm|mv|cp|del|Set-Content|Out-File|Remove-Item|Move-Item|Copy-Item)\b|\bsed\s+-i/.test(x.replace(/&gt;/g, ">").replace(/2>&1|2>\/dev\/null|>\s*\$null|>\s*nul\b/gi, ""))));
    if (wrote.length) fail(`${t.name}: read-only turn`, wrote.map((x) => x.slice(0, 80)).join(" | "));
    console.log(`--- the DM's answer (${t.name}) ---\n${answer}\n-----------------------`);
  }
  info("read the answers above: Rule Zero (no PC acts, speaks, chooses or feels), the cost of living leaves the sheet to the " +
    "player, the Ruinous Motivation is an offer in a whisper, the voyage keeps the days to the next event to itself");
}
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
