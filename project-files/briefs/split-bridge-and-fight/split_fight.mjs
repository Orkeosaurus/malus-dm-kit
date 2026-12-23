// Cuts malus-narrator/fight.js into its parts, word for word (brief project-files/briefs/split-bridge-and-fight.md, Build 2).
// Run from the clone's top folder, after `npm ci --prefix tools/lint` (it reads the file with ESLint's own parser):
//   node project-files/briefs/split-bridge-and-fight/split_fight.mjs            says what goes where, writes nothing
//   node project-files/briefs/split-bridge-and-fight/split_fight.mjs --write    writes the parts and the new fight.js
//   node project-files/briefs/split-bridge-and-fight/split_fight.mjs --same <old fight.js>
//        proves the parts on disk hold the old file's code: every declaration's text is the same but for the edits below
// A name no part claims stops it (UNASSIGNED): a build that landed since added it; give it a part in PARTS.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = process.cwd(), DIR = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const need = createRequire(path.join(ROOT, "tools/lint/package.json"));
const espree = need("espree"), scopes = need("eslint-scope");
const fail = (why) => { console.log(`FAIL ${why}`); process.exit(1); };

// part -> [what it holds, names or "from..to" (the order of the old file)]; a name listed by itself wins over a range;
// one that is not in the file is passed over and named (a build took it away, or its branch has not landed: groupMade,
// fireOf and strikeBlast come with the Incendiary fix, #121)
const PARTS = {
  "fight-lines": ["Reading the DM's lines (pure): names, hit locations, \"> Attack:\", \"> Damage:\", a fall, \"> Test for\".", "lc..tokenNamed"],
  "fight-rules": ["The rules' sums (pure): who defends with what, Advantage, Surprise, held hits, misfires, Deathblow, shots into a melee.",
    "defencesAgainst..endSurprise", "longerWait", "heldHit", "holdFor", "REROLL_MS", "DEAR_MS", "MOMENT_MS", "misfireOf", "deathblowWhy", "deathblowStep",
    "MELEE_SHOT..groupHit", "OUTNUMBERED", "advantageAfterLoss"],
  "fight-words": ["What the DM is told (pure): the line of every result, refusal, misfire, scatter, Blast and Deathblow. pages.py's look-ups match these words.",
    "TAG", "HOLD_HEAD", "holdLine", "heldRefusal", "cardText", "failLine", "testText..reloadLine", "misfireHoldFor..scatterHoldLine", "DEATHBLOW_WHY", "deathblowNote",
    "strayText", "groupText", "untrainedRefusal", "offLine", "shotRefusal", "fallText"],
  "fight-table": ["What every part shares: the game, the table GM's window, a token's and a sheet's facts, the engine's records, one line to the bridge (tellDM).",
    "MOD", "MACHINE", "BRIDGE", "WANT_MS", "YOUNG_MS", "CHANNEL", "F", "G..afterBlow", "wake", "recs..withSheets", "ensureOppose", "openHandler", "rollerOf", "playerName",
    "setFlag", "tokenFacts", "targetTokenId", "tokenDoc", "combatantOf", "isDown", "engagedOn", "engagedTokens", "tokenOf", "sizeNum", "hasTrait"],
  "fight-harm": ["Harm put on a sheet: Critical Wounds, Oops!, 0 Wounds, Advantage moved and taken back, \"> Damage:\", a spell's harm, a reload.",
    "CRIT_WAIT_MS", "CRIT_TAKE_MS", "moveAdvantage..atZero", "namedDamage", "spellHarm", "failed"],
  "fight-odds": ["What a roll counts before it is made: shots at the Engaged and into a melee, the off-hand, Ranged groups, a vehicle's Size, outnumbering (afterSetup).",
    "shotBlocked..afterSetup"],
  "fight-attack": ["An attack begins: the DM's line, a PC's button, a roll from the sheet, a stray shot, a touch; and the defence rolled for it.",
    "defenceOptions", "clearStaleOppose", "engineTakes", "preparePCAttack", "isStraying", "borrowShot..rollDefence", "SHEET_WAIT_MS..sheetRoll", "npcAttack", "touchAttack"],
  "fight-chain": ["A second blow in the same Turn: Deathblow (Core p. 160) and Dual Wielder's second strike (Core p. 136).",
    "chains", "deathblow", "duals..dualStrike"],
  "fight-luck": ["Fortune around a hit: a nemesis's lost defence held for the DM, a player's spend after the hit landed.",
    "LUCK_MS..lateSkill", "whisperPlayer", "holdSay", "holdEnd"],
  "fight-settle": ["An attack ends: the opposed result or the failed shot, applied once and told in one line.",
    "factsOf", "unopposedWhy", "onResult", "groupMade", "fireOf", "cardFacts", "settle..settledInfo", "defenderGone", "onFailedShot"],
  "fight-blast": ["A misfire on the shooter, a missed throw's scatter and a Blast, on the map and the sheets.", "applyMisfire..blastAt", "strikeBlast"],
  "fight-run": ["The DM's replies: read every 2 seconds, a reply's lines played in the order written.", "noteTestLine..playOrders"],
  "fight-rounds": ["Advantage at the end of a Round, and all of it lost on a Condition or Wounds.", "noteAdvantage..onCombatEnd"],
  "fight-offers": ["Every client: the guard on Apply Damage, and a player's Defend and Hit choices.", "resultFor..fightOffers"],
  "fight-test": ["The PC step's test channel (dm-kit/build-test/fight-engine): what a test may ask the engine's window.", "TEST_RUNS..onTestAsk"],
  fight: ["", "BUILD", "initFight"],
};
// The only code that changes: `playing` was written from two parts (an import cannot be), and F read BUILD, which stays in
// fight.js, before it exists.
const EDITS = {
  "fight-run": [["playing = playing.then", "RUN.playing = RUN.playing.then"]],
  "fight-test": [["playing = playing.then", "RUN.playing = RUN.playing.then"], ["build: BUILD, quiet", "build: F.build, quiet"]],
  "fight-table": [["const F = { build: BUILD, ", "const F = { "], ["told: 0, last: null };", "told: 0, last: null, playing: Promise.resolve() };"]],
};

function read(file) {
  const src = fs.readFileSync(file, "utf8");
  const ast = espree.parse(src, { ecmaVersion: "latest", sourceType: "module", range: true, loc: true });
  const top = scopes.analyze(ast, { ecmaVersion: 2024, sourceType: "module" }).scopes.find((s) => s.type === "module");
  const items = ast.body.map((n) => {
    const d = n.type === "ExportNamedDeclaration" && n.declaration ? n.declaration : n;
    const names = d.type === "VariableDeclaration" ? d.declarations.map((x) => x.id.name) : d.id ? [d.id.name] : [];
    return { type: n.type, exported: n !== d, names, line: n.loc.start.line, range: n.range, refs: new Set() };
  });
  for (const v of top.variables) for (const r of v.references) {
    const at = r.identifier.range[0], it = items.find((x) => x.range[0] <= at && at < x.range[1]);
    if (it && !it.names.includes(v.name)) it.refs.add(v.name);
  }
  return { src, ast, items, named: items.filter((x) => x.names.length) };
}
const textOf = (f, it) => f.src.slice(it.range[0], it.range[1]).replace(/^export /, "");
const edited = (part, s) => (EDITS[part] ?? []).reduce((t, [a, b]) => t.split(a).join(b), s);

const absent = new Set();
function homes(named) {
  const home = new Map(), at = (n) => { const i = named.findIndex((x) => x.names.includes(n)); if (i < 0) fail(`a range in PARTS begins or ends at ${n}, which fight.js no longer has: name its neighbour there`); return i; };
  for (const pass of ["one", "range"]) for (const [part, [, ...list]] of Object.entries(PARTS)) for (const e of list) {
    const [a, b] = e.split("..");
    if ((pass === "one") !== (b === undefined)) continue;
    if (b === undefined && !named.some((x) => x.names.includes(a))) { absent.add(a); continue; }
    const single = new Set(Object.values(PARTS).flatMap(([, ...l]) => l.filter((x) => !x.includes(".."))));
    for (const it of named.slice(at(a), at(b ?? a) + 1)) for (const n of it.names) {
      if (b !== undefined && single.has(n)) continue;
      if (home.has(n)) fail(`${n} is in ${home.get(n)} and in ${part}`);
      home.set(n, part);
    }
  }
  const lost = named.flatMap((it) => it.names.filter((n) => !home.has(n)).map((n) => `${n} (line ${it.line})`));
  if (lost.length) fail(`UNASSIGNED: ${lost.join(", ")}`);
  return home;
}

if (process.argv.includes("--same")) {
  const old = read(process.argv[process.argv.indexOf("--same") + 1]), home = homes(old.named), now = new Map(), out = new Set();
  for (const part of Object.keys(PARTS)) {
    const f = read(path.join(DIR, `${part}.js`));
    for (const it of f.named) { if (now.has(it.names[0])) fail(`${it.names[0]} is declared twice`); now.set(it.names[0], { part, text: textOf(f, it) }); }
    if (part === "fight") for (const n of f.ast.body) if (n.type === "ExportNamedDeclaration") for (const s of n.specifiers) out.add(s.exported.name);
    if (part === "fight") for (const it of f.named) if (it.exported) out.add(it.names[0]);
  }
  const bad = [];
  for (const it of old.named) {
    const n = it.names[0], got = now.get(n);
    if (n === "playing") continue;                    // now RUN.playing
    if (!got) bad.push(`${n}: gone`);
    else if (got.text !== edited(home.get(n), textOf(old, it))) bad.push(`${n}: changed`);
    now.delete(n);
  }
  for (const it of old.named) if (it.exported) for (const n of it.names) if (!out.delete(n)) bad.push(`${n}: fight.js no longer exports it`);
  for (const n of [...now.keys()]) bad.push(`${n}: new`);
  for (const n of out) bad.push(`${n}: fight.js exports it now`);
  if (bad.length) fail(bad.join("\n     "));
  console.log(`PASS ${old.named.length} declarations, the same code; fight.js exports the same names`);
  process.exit(0);
}

const f = read(path.join(DIR, "fight.js")), home = homes(f.named);
const imported = new Map();         // a name from another module -> {from, name}
for (const n of f.ast.body) if (n.type === "ImportDeclaration") for (const s of n.specifiers) imported.set(s.local.name, { from: n.source.value, name: s.imported.name });
const inPart = (p) => f.named.filter((it) => home.get(it.names[0]) === p);
const crossed = new Set(), wants = {};
for (const p of Object.keys(PARTS)) {
  const w = wants[p] = new Map();
  for (const it of inPart(p)) for (const n of it.refs) {
    const h = home.get(n);
    if (n === "BUILD" || n === "playing" || h === p) continue;      // EDITS: F.build and RUN.playing
    const from = h ? `./${h}.js` : imported.get(n).from;
    if (h) crossed.add(n);
    w.set(from, (w.get(from) ?? new Set()).add(n));
  }
}
for (const [p, n] of [["fight-test", "F"], ["fight-test", "RUN"], ["fight", "F"], ["fight-run", "RUN"]]) { wants[p].get("./fight-table.js").add(n); crossed.add(n); }

// each declaration with the comments above it
const chunks = new Map();
let end = f.src.indexOf("\n", f.items.filter((x) => x.type === "ImportDeclaration").at(-1).range[1]) + 1;
for (const it of f.named) {
  const stop = f.src.indexOf("\n", it.range[1]) + 1 || f.src.length, lead = f.src.slice(end, it.range[0]);
  chunks.set(it, lead + (!it.exported && it.names.some((n) => crossed.has(n)) ? "export " : "") + f.src.slice(it.range[0], stop));
  end = stop;
}
const wrap = (head, names, tail) => {             // at most 160 characters a line
  const lines = [head];
  names.forEach((n, i) => { const w = n + (i < names.length - 1 ? "," : ""); if ((lines.at(-1) + " " + w).length > 160) lines.push("  " + w); else lines[lines.length - 1] += " " + w; });
  return lines.join("\n") + tail;
};
const why = new Map();              // the old file's comment on an import goes along with it
for (const n of f.ast.body) if (n.type === "ImportDeclaration") why.set(n.source.value, f.src.slice(n.range[1], f.src.indexOf("\n", n.range[1])).trimEnd());
const importLines = (p) => [...wants[p]].sort(([a], [b]) => (a.startsWith("./fight-") - b.startsWith("./fight-")) || a.localeCompare(b))
  .map(([from, set]) => wrap("import {", [...set].map((n) => { const o = imported.get(n); return o && o.name !== n ? `${o.name} as ${n}` : n; }), ` } from "${from}";${why.get(from) ?? ""}`));

const files = {};
for (const p of Object.keys(PARTS)) {
  const body = edited(p, inPart(p).map((it) => chunks.get(it)).join("")).replace(/^let playing = Promise\.resolve\(\);\n/m, "").replace(/^\n+/, "");
  if (p !== "fight") {
    files[p] = `// Fights by code (fight.js), a part: ${PARTS[p][0]}\n// fight.js holds the map of the parts and passes on what other files import.\n${importLines(p).join("\n")}\n\n${body}`;
    continue;
  }
  const map = Object.entries(PARTS).filter(([k]) => k !== "fight").map(([k, [about]]) => `//   ${`${k}.js`.padEnd(17)} ${about}`);
  const pass = {};
  for (const it of f.named) if (it.exported) for (const n of it.names) if (home.get(n) !== "fight") (pass[home.get(n)] ??= []).push(n);
  const head = f.src.slice(0, f.ast.body[0].range[0]).trimEnd();
  files[p] = [head, "//", "// The parts (split by job, 2026-12, brief project-files/briefs/split-bridge-and-fight.md):", ...map,
    "// Other files import from fight.js, never from a part. A change to any part changes BUILD here, or a test keeps the old code.",
    "// A part's top-level code uses nothing of another part (they import each other in rings): inside functions only.",
    ...importLines(p), ...Object.entries(pass).map(([h, ns]) => wrap("export {", ns, ` } from "./${h}.js";`)), "",
    body.replace(/(\/\/ -+ wiring\n)?export function initFight/, "// ---------------------------------------------------------------- wiring\nF.build = BUILD;\nexport function initFight")].join("\n");
}
let total = 0;
for (const [p, text] of Object.entries(files)) {
  const n = text.split("\n").length - 1;
  total += n;
  console.log(`${p.padEnd(13)} ${String(n).padStart(4)} lines, ${String(inPart(p).length).padStart(3)} declarations`);
  if (process.argv.includes("--write")) fs.writeFileSync(path.join(DIR, `${p}.js`), text.endsWith("\n") ? text : `${text}\n`);
}
if (absent.size) console.log(`not in the file, passed over: ${[...absent].join(", ")}`);
console.log(`${total} lines in ${Object.keys(files).length} files, from ${f.src.split("\n").length - 1} in one${process.argv.includes("--write") ? "" : " (nothing written: add --write)"}`);
