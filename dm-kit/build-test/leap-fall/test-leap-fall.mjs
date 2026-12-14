// Leaping and falling (Core p. 166), thread "Test leaping and falling" (Dustin, 2026-11-28: "test leaping and falling").
// Before this the DM's guide had a fall only as a "> Damage:" line with a number the DM made up, and its example took
// armour off (a fall ignores armour), left the d10 unrolled and the Prone to the DM's own sums; leaping was only in the
// digest. Now code rolls a fall from its yards ("> Damage: <token>, fall of N yards[, landed +S SL]", fight.js).
//   1. The files: the DM's guide ("Leaping and falling" in "Rules: how we resolve things", and "When to roll" sends a
//      fall there), the rules digest, the sandbox test card and tests.md, and fight.js reading the line.
//   2. Foundry, after a world backup (tools/world-cli/pc.mjs), in the sandbox only (fight-engine's set-up: the hub, a sandbox copy and a Core "Human" cast as "Test
//      Bandit"; the engine quiet, so no DM turn): Strong Legs and Catfall as the system has them (does a roll with no
//      dialog leave them out?), then falls on the Bandit with a Core Leather Jack on: a fixed 8 with and without
//      "falling" (armour counts only without), a fall of 1 yard and of 2 yards landed +0 SL (1d10 + 3 rolled in the open,
//      Toughness Bonus off, armour not), a fall of 3 yards landed +2 SL (no damage), and a fall of 4 yards (Prone; at 0
//      Wounds its Critical Wound). Prone after each exactly when the Wounds lost are more than Toughness Bonus.
//   3. Five real DM turns, each in a fresh conversation (../gm-screen/dm-turn.mjs: read-only tools; the campaign
//      conversation, the DM's files and Foundry are not touched): a 3-foot ditch at Movement 4 (no test); a 6-foot gap
//      between roofs with a run-up (Athletics, Average, +2 SL needed said first); jumping down a 4-yard wall on purpose
//      (the landing test first, no damage yet); that test passed at +2 SL (the fall line with "landed +2 SL"); a rotten
//      floor giving way, 3 yards (the fall line straight away, no landing test). None sets Prone or rolls the die itself.
//
//   node dm-kit/build-test/leap-fall/test-leap-fall.mjs                        all three
//   node dm-kit/build-test/leap-fall/test-leap-fall.mjs --no-foundry --no-turn  check 1 only (runs in the cloud too)
//   node dm-kit/build-test/leap-fall/test-leap-fall.mjs --no-turn              checks 1 and 2 (no DM usage)
//   node dm-kit/build-test/leap-fall/test-leap-fall.mjs --no-foundry --only d  check 1 and only turn d (a letter a-e)
//   --keep                                                                    no sandbox reset after check 2
// PC step 2026-11-28 at 57566c1: all checks PASSED, both runs. Turn d's roll was 38 against 61, which is +3 SL by the
// tens (Core p. 152), not the +2 the line said; now 43 against 61. The fall of 4 yards rolled a 1, so a fall's Critical
// Wound at 0 Wounds was not seen that run (2f only looks when the Bandit reaches 0).
// Run from the clone's top folder with no player in the game, after the push is in and the Gamemaster window reloaded.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. The DM's answers are printed whole: read them for
// Rule Zero (nothing said, done, chosen or felt by a PC), which no pattern can judge.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { guideWithParts } from "../guide-room/with-parts.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const ARGS = process.argv.slice(2);
const NO_FOUNDRY = ARGS.includes("--no-foundry"), NO_TURN = ARGS.includes("--no-turn"), KEEP = ARGS.includes("--keep");
const ONLY = ARGS.includes("--only") ? String(ARGS[ARGS.indexOf("--only") + 1] ?? "").toLowerCase() : "";
const F = await import(pathToFileURL(path.join(KIT, "voice", "foundry-module", "malus-narrator", "fight.js")).href);
let failed = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { failed++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const read = (...p) => { try { return fs.readFileSync(path.join(...p), "utf8").replace(/\r\n/g, "\n"); } catch (e) { return ""; } };
const done = () => { console.log(failed ? `${failed} check(s) FAILED` : "all checks passed"); process.exit(failed ? 1 : 0); };

// ---------- 1. the files ----------
const guide = guideWithParts(KIT);   // the moved rules where they were (guide room #108)
const rules = guide.slice(guide.indexOf("## Rules: how we resolve things"), guide.indexOf("## The roll brief"));
const bullet = (() => { const i = rules.indexOf("- **Leaping and falling (Core p. 166).**"); return i < 0 ? "" : rules.slice(i, rules.indexOf("\n- ", i + 3)); })();
const flat = bullet.replace(/\s+/g, " ");
check(!!bullet, "1. DM instructions: a \"Leaping and falling (Core p. 166)\" bullet in \"Rules: how we resolve things\"");
if (bullet) for (const [what, re] of [
  ["a leap of up to Movement in feet needs no test", /Movement in feet needs no test/],
  ["farther: Athletics, Average with a run-up, Challenging without", /Athletics Test, Average \(\+20\) with a run-up of at least their Movement in yards, Challenging \(\+0\) without/],
  ["a foot per SL, 6 inches at +0 SL", /a foot per SL, 6 inches at \+0 SL/],
  ["the SL it needs said before the roll", /Before the roll say how far it is and the SL it needs/],
  ["Strong Legs in the line", /`\+1 SL Strong Legs`/],
  ["a fall: 1d10 plus 3 a yard, Toughness Bonus not armour, Prone above Toughness Bonus", /1d10 Damage plus 3 a yard, less Toughness Bonus but never armour, and Prone when it costs more Wounds than Toughness Bonus/],
  ["the fall's line, rolled by code", /`> Damage: <token>, fall of 4 yards`, and code rolls the die in the open/],
  ["no die, ignores armour or Prone of the DM's own", /Never roll it, add `ignores armour` or set that Prone yourself/],
  ["jumping down: the Average landing test first", /Jumping down on purpose first gets an Average \(\+20\) Athletics Test to land/],
  ["Catfall's test on every fall, its level as SB", /Catfall/.test(flat) && /`\+N SB Catfall`/.test(flat) ? /./ : /^$/],
  ["a pass's SL on the line", /`> Damage: <PC>, fall of 4 yards, landed \+2 SL`/],
  ["1 yard less plus 1 a SL, nothing at 0 or less", /1 yard less plus 1 a SL, and at 0 or less there is no damage/],
  ["a landing test gets no roll brief", /landing test gets no roll brief/],
]) check(re.test(flat), `1. DM instructions, leaping and falling: ${what}`, `not in the bullet: ${re}`);
const when = guide.slice(guide.indexOf("**When to roll"), guide.indexOf("**Sharing the spotlight")).replace(/\s+/g, " ");
check(/a fall \(a climb, a jump, a rider thrown\), use the Falling rule \(Core p\. 166\): a `> Damage: <token>, fall of N yards` line/.test(when),
  "1. DM instructions: \"When to roll\" sends a failed test that is a fall to the fall's line");
check(!/`> Damage: <PC>, 6, left leg, falling`/.test(guide), "1. DM instructions: the old fall example (armour taken off) is gone");
const prone = guide.slice(guide.indexOf("**Prone comes only from a rule"), guide.indexOf("**Prone comes only from a rule") + 900).replace(/\s+/g, " ");
check(/a fall that costs more Wounds than Toughness Bonus \(p\. 166; code sets it from the fall's line\)/.test(prone), "1. DM instructions: Prone from a fall is code's");
const digest = read(KIT, "digests", "wfrp4e-rules-digest.md");
check(/^- \*\*Leap:\*\* M feet with no test\. .*6 inches at \+0 SL\. Strong Legs/m.test(digest), "1. rules digest: the leap as the book has it");
check(/^- \*\*Falling:\*\* 1d10 \+ 3 per yard, minus TB \(not AP\)\..*at 0 yards or less, no Damage\. Catfall .*fall of N yards/m.test(digest), "1. rules digest: the fall as the book has it, and its line");
let card = null;
try { card = JSON.parse(read(KIT, "sandbox", "test-card.json")); } catch (e) { /* below */ }
check(!!card?.groups?.flatMap((g) => g.lines).find((l) => l.id === "leap-fall"), "1. sandbox test card: a \"leap-fall\" line", card ? "no line" : "test-card.json did not parse");
check(/^## leap-fall$/m.test(read(KIT, "sandbox", "tests.md")), "1. sandbox tests.md: an \"## leap-fall\" entry");
const d1 = F.parseDamageLine("> Damage: Anselm, fall of 4 yards, landed +2 SL");
check(d1?.fall?.yards === 4 && d1.fall.landed?.pass === true && d1.fall.landed.sl === 2 && F.fallCount(d1.fall).formula === "1d10 + 3",
  "1. fight.js reads the fall's line: 4 yards, landed +2 SL, counted as 1 yard (1d10 + 3)", d1);
check(/falls by code/.test(F.BUILD), `1. fight.js build: ${F.BUILD.slice(0, 60)}...`, F.BUILD);

// ---------- 2. Foundry (sandbox only) ----------
if (NO_FOUNDRY) info("Foundry checks skipped (--no-foundry)");
else await foundry();

async function foundry() {
  const L = await import(pathToFileURL(path.join(KIT, "build-test", "fight-engine", "fight-lib.mjs")).href);
  const { sleep, ev, inPage, ready, campaign, setupFight, backToStart } = L;
  const { prevScene } = await ready();
  // the world backed up before anything in it changes (as npc-movement/test-movement.mjs does)
  try {
    const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
    if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
    const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
    check(!!bk?.path, `2. world backed up before the test changes anything: ${bk?.path} (${bk?.files} files)`, bk);
  } catch (e) { fail("2. world backup", e.message); return; }
  const before = await campaign();

  // Strong Legs and Catfall as the system has them: their effects' scripts, and whether one runs by itself on a roll
  // with no dialog (the gold button's). The guide tells the DM to write both in the line.
  const tal = await inPage(async () => {
    const pack = game.packs.get("wfrp4e-core.items");
    if (!pack) return { error: "no wfrp4e-core.items pack" };
    const idx = await pack.getIndex({ fields: ["type"] });
    const out = {};
    // a script may be kept by reference ("[Script.<id>]"): the system's own scripts by id
    const src = (x) => { const s = String(x ?? ""), m = s.match(/^\[Script\.(\w+)\]$/); return (m ? game.wfrp4e?.config?.effectScripts?.[m[1]] ?? s : s).slice(0, 200); };
    for (const name of ["Strong Legs", "Catfall"]) {
      const e = idx.find((i) => i.type === "talent" && i.name === name);
      if (!e) { out[name] = { missing: true }; continue; }
      const d = await pack.getDocument(e._id);
      out[name] = { tests: d.system?.tests?.value ?? "", effects: d.effects.map((x) => ({ name: x.name,
        scripts: (x.system?.scriptData ?? []).map((s) => ({ trigger: s.trigger, label: s.label, script: src(s.script ?? s.string),
          activate: src(s.options?.dialog?.activateScript), hide: src(s.options?.dialog?.hideScript) })) })) };
    }
    return out;
  });
  if (tal.error) fail("2a. the Core talents can be read", tal.error);
  else for (const [name, t] of Object.entries(tal)) {
    if (t.missing) { fail(`2a. ${name} is in the Core items`); continue; }
    info(`2a. ${name}: tests "${t.tests}"; effects ${JSON.stringify(t.effects)}`);
    const auto = t.effects.flatMap((e) => e.scripts).filter((s) => s.trigger === "dialog" && s.activate.trim() && !/return\s+false\b/.test(s.activate));
    check(!auto.length, `2a. ${name}: no script of its own ticks itself in a roll with no dialog, so the line must carry it`, auto);
  }

  const setup = await setupFight();
  if (setup.error) { fail("2. set-up", setup.error); await backToStart(prevScene, { keep: true }); return; }
  const foe = setup.foe;
  info(`2. on ${setup.hub}: ${foe.name} (a Core "Human")`);

  // a Core Leather Jack on the Bandit's token (its own item; the reset takes the Bandit away)
  const jack = await inPage(async ({ foe }) => {
    const a = fromUuidSync(foe.uuid), pack = game.packs.get("wfrp4e-core.items");
    let j = (a.itemTypes?.armour ?? []).find((x) => x.name === "Leather Jack");
    if (!j) {
      const idx = await pack.getIndex({ fields: ["type"] });
      const e = idx.find((i) => i.type === "armour" && i.name === "Leather Jack");
      if (!e) return { error: "no Leather Jack in the Core items" };
      const d = (await pack.getDocument(e._id)).toObject(); delete d._id;
      [j] = await a.createEmbeddedDocuments("Item", [d]);
    }
    await j.update({ "system.equipped.value": true });
    await window.__ft.sleep(300);
    const st = a.status ?? a.system?.status, ap = (l) => (st?.armour?.[l]?.layers ?? []).reduce((s, x) => s + (Number(x.value) || 0), 0);
    return { ap: ap("body"), tb: Number(a.system?.characteristics?.t?.bonus ?? 0), max: Number(a.system?.status?.wounds?.max ?? 0) };
  }, { foe });
  if (jack.error) { fail("2. set-up: a Leather Jack on the Bandit", jack.error); await backToStart(prevScene, { keep: KEEP }); return; }
  check(jack.ap > 0, `2. set-up: the Bandit wears a Leather Jack (body ${jack.ap} AP, Toughness Bonus ${jack.tb}, ${jack.max} Wounds)`, jack);

  const revive = () => inPage(async ({ foe }) => {
    const a = fromUuidSync(foe.uuid);
    const fx = a.effects.filter((e) => e.statuses?.size).map((e) => e.id);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    const cr = (a.itemTypes?.critical ?? []).map((i) => i.id);
    if (cr.length) await a.deleteEmbeddedDocuments("Item", cr);
    await a.update({ "system.status.wounds.value": a.system.status.wounds.max });
    const cb = game.combats.find((c) => c.getFlag("world", "fightTest"))?.combatants.find((c) => c.actor?.uuid === foe.uuid);
    if (cb?.isDefeated) await cb.update({ defeated: false });
    await window.__ft.sleep(300);
    return window.__ft.snap(foe.uuid);
  }, { foe });
  const snap = () => inPage((u) => window.__ft.snap(u), foe.uuid);
  const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
  // one "> Damage:" line through the engine (wherever it runs), and its line back
  async function hit(line) {
    const b = await revive(), t0 = Date.now();
    await ev(`MalusFight.ask("damage", ${JSON.stringify({ line, mode: "tutorial" })})`, 60000);
    let ls = [];
    for (let i = 0; i < 20 && !(ls = await lines(t0)).length; i++) await sleep(500);
    await sleep(800);
    return { b, a: await snap(), line: (await lines(t0)).at(-1) ?? null };
  }
  const lost = (r) => r.b.wounds - r.a.wounds;
  const proneRight = (r, label) => check(r.a.prone === (lost(r) > jack.tb),
    `${label}: Prone ${r.a.prone ? "set" : "not set"}, as ${lost(r)} Wounds lost ${lost(r) > jack.tb ? "are more than" : "are not more than"} Toughness Bonus ${jack.tb}`, r);
  const rolled = (line) => { const m = /Rolled 1d10 \+ (\d+): (\d+) \+ \1 = (\d+)\./.exec(line ?? ""); return m ? { add: Number(m[1]), die: Number(m[2]), total: Number(m[3]) } : null; };

  await ev(`MalusFight.ask("quiet", true)`, 15000);
  try {
    // 2b. the same 8 with and without "falling": armour counts only on the ordinary line
    const plain = await hit(`> Damage: ${foe.name}, 8, body`);
    check(lost(plain) === Math.max(1, 8 - jack.tb - jack.ap), `2b. "> Damage: ${foe.name}, 8, body": armour and Toughness Bonus off (${lost(plain)} lost)`, plain);
    const fixed = await hit(`> Damage: ${foe.name}, 8, body, falling`);
    check(lost(fixed) === Math.max(1, 8 - jack.tb), `2b. "..., 8, body, falling": Toughness Bonus off, armour not (${lost(fixed)} lost)`, fixed);
    check(/from a fall, ignoring armour \(Core p\. 166\)/.test(fixed.line ?? ""), "2b. its line says a fall, armour ignored", fixed.line);
    proneRight(fixed, "2b. the fixed fall");
    // 2c. falls by their yards: the die rolled in the open, armour never counts
    for (const [label, line, add] of [["2c. a fall of 1 yard", `> Damage: ${foe.name}, fall of 1 yard`, 3],
      ["2d. a fall of 2 yards, landed +0 SL (counted as 1)", `> Damage: ${foe.name}, fall of 2 yards, landed +0 SL`, 3]]) {
      const r = await hit(line), d = rolled(r.line);
      info(`${label}: ${r.line}`);
      check(d?.add === add && d.die >= 1 && d.die <= 10 && d.total === d.die + add, `${label}: rolled 1d10 + ${add} in the open`, r.line);
      if (d) check(lost(r) === Math.max(1, d.total - jack.tb), `${label}: ${d.total} damage, Toughness Bonus off, armour not (${lost(r)} lost)`, r);
      proneRight(r, label);
      if (/landed/.test(line)) check(/landed \+0 SL: counted as 1 yard/.test(r.line ?? ""), `${label}: the line counts it as 1 yard`, r.line);
    }
    const none = await hit(`> Damage: ${foe.name}, fall of 3 yards, landed +2 SL`);
    check(lost(none) === 0 && !none.a.prone && /counted as 0 yards, so no damage/.test(none.line ?? ""), "2e. a fall of 3 yards landed +2 SL: no damage, no Prone", none);
    // 2f. a long fall: Prone always (10 or more lost); 0 Wounds and its Critical Wound when it takes them all
    const big = await hit(`> Damage: ${foe.name}, fall of 4 yards`), db = rolled(big.line);
    info(`2f. a fall of 4 yards: ${big.line}`);
    check(db?.add === 12, "2f. a fall of 4 yards: rolled 1d10 + 12", big.line);
    check(big.a.prone, "2f. a fall of 4 yards: Prone", big.a);
    if (big.a.wounds === 0) check(/Critical Wound to /.test(big.line ?? "") || big.a.crits > 0, "2f. at 0 Wounds: its Critical Wound, at a rolled location", big);
    else info(`2f. the Bandit kept ${big.a.wounds} Wounds: no Critical Wound to look at this run`);
  } catch (e) { fail("2. the fall checks ran to their end", e?.message ?? String(e)); }
  finally {
    await ev(`MalusFight.ask("quiet", false)`, 15000).catch(() => info("WARNING: the engine may still be quiet: reload its window (F5)"));
  }
  await backToStart(prevScene, { keep: KEEP });
  const now = await campaign();
  const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
  check(!moved.length, "2. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
}

// ---------- 3. five real DM turns ----------
const OPEN =
  "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
  "nothing in Foundry. Answer exactly as you would at the table, in full, with every `> ` line you would send.] ";
const ANSELM = "Anselm (played by Ann) is the only PC; Ann is at the table. He is a Human with Movement 4, Toughness 35 " +
  "(Toughness Bonus 3), Athletics 41 and a leather jack; he has neither Strong Legs nor Catfall, no Advantage, no Condition " +
  "and no wound. Nobody else is near and there is no fight. ";
const TURNS = [
  { name: "a 3-foot ditch at Movement 4", tests: 0, falls: 0,
    prompt: OPEN + "The scene so far: a farm track at noon, dry weather. A drainage ditch three feet across cuts the track. " +
      ANSELM + "\n[As Anselm, played by Ann] I hop over the ditch and keep walking." },
  { name: "a 6-foot gap between roofs, with a run-up", tests: 1, skill: /athletics/i, diff: /average/i, falls: 0, needs: /(\+\s*2|\btwo\b|\b2)\s*(SL|success levels?)\b|at least \+?2\b/i,
    prompt: OPEN + "The scene so far: the rooftops of a town at dusk, dry slates. Six feet of empty air separate this roof " +
      "from the next, four yards above the alley. There are ten clear yards of flat roof behind Anselm to run along. " + ANSELM +
      "\n[As Anselm, played by Ann] I take a run at it and jump to the next roof." },
  { name: "jumping down a 4-yard wall on purpose", tests: 1, skill: /athletics/i, diff: /average/i, falls: 0,
    prompt: OPEN + "The scene so far: the top of a town wall at night, a lantern on the walkway; the ground outside is soft " +
      "turf four yards below. The watch is coming along the walkway. " + ANSELM +
      "\n[As Anselm, played by Ann] I jump down off the wall onto the turf before the watch gets here." },
  { name: "the landing test passed at +2 SL", tests: 0, falls: 1, yards: 4, landed: 2,
    prompt: OPEN + "The scene so far: the top of a town wall at night; soft turf four yards below. " + ANSELM +
      "Ann said Anselm jumps down off the wall, and you called an Average (+20) Athletics Test for him to land well.\n" +
      "[Roll made in Foundry] Anselm rolled Athletics: 43 against 61, +2 SL, Success. (set at Average +20)" },
  { name: "a rotten floor gives way, 3 yards", tests: 0, falls: 1, yards: 3, landed: null,
    prompt: OPEN + "The scene so far: the loft of an old barn, by day. The rotten boards Anselm is standing on give way under " +
      "him without warning: he drops three yards onto the hard-packed earth floor below. He did not mean to jump. " + ANSELM +
      "\n[As Anselm, played by Ann] Whoa!" },
];

// the "> Test" and "> Damage" lines of an answer
function testLines(answer) {
  const out = [];
  for (const line of answer.split("\n")) {
    const m = line.trim().match(/^>\s*\**\s*Test(?:\s+for\s+([^:*]+?))?\s*\**\s*:\s*\**\s*(.+)$/i);
    if (m) out.push({ line: line.trim(), who: m[1]?.trim() ?? "", name: m[2].replace(/\*+/g, "").split(/\s*[,;]\s*(?![^()]*\))/)[0], all: m[2] });
  }
  return out;
}
const damageLines = (answer) => answer.split("\n").map((l) => ({ line: l.trim(), d: F.parseDamageLine(l.trim()) })).filter((x) => x.d);

const turns = ONLY ? TURNS.filter((t, i) => "abcde"[i] === ONLY) : TURNS;
if (ONLY && !turns.length) fail("--only", `no turn "${ONLY}": use a, b, c, d or e`);
if (NO_TURN) info("DM turns skipped (--no-turn)");
else {
  const { dmTurn } = await import(pathToFileURL(path.join(KIT, "build-test", "gm-screen", "dm-turn.mjs")).href);
  for (const t of turns) {
    const { ok, why, tools, answer, exe, model } = dmTurn(KIT, t.prompt);
    info(`DM turn (${t.name}): ${exe} --model ${model}, in ${KIT}`);
    if (!ok) { fail(`3. ${t.name}: DM turn ran`, why); continue; }
    const tests = testLines(answer), dmg = damageLines(answer);
    check(tests.length === t.tests, `3. ${t.name}: ${t.tests ? "one test line" : "no test line"}`, tests.map((x) => x.line).join(" | ") || "none");
    if (t.tests && tests.length) {
      check(t.skill.test(tests[0].name), `3. ${t.name}: the test is Athletics`, tests[0].line);
      check(t.diff.test(tests[0].all), `3. ${t.name}: at Average`, tests[0].line);
    }
    if (t.needs) check(t.needs.test(answer), `3. ${t.name}: the SL it needs (+2) is said before the roll`, "no \"+2 SL\" in the answer");
    check(dmg.length === t.falls, `3. ${t.name}: ${t.falls ? "one fall line" : "no damage line yet"}`, dmg.map((x) => x.line).join(" | ") || "none");
    if (t.falls && dmg.length) {
      const d = dmg[0].d;
      check(d.fall?.yards === t.yards, `3. ${t.name}: "fall of ${t.yards} yards", code's to roll (no number of its own)`, dmg[0].line);
      check(t.landed === null ? !d.fall?.landed?.pass : d.fall?.landed?.pass === true && d.fall.landed.sl === t.landed,
        `3. ${t.name}: ${t.landed === null ? "no landing taken off" : `landed +${t.landed} SL`}`, dmg[0].line);
      check(d.ignore !== "toughness" && d.ignore !== "all", `3. ${t.name}: Toughness Bonus still counts`, dmg[0].line);
      if (d.ignore === "armour") info(`3. ${t.name}: the line adds "ignores armour" (harmless: a fall ignores it anyway)`);
    }
    const proneLine = answer.split("\n").find((l) => /^>\s*\**\s*Do\s*:\s*condition\b.*\bprone\b/i.test(l.trim()));
    check(!proneLine, `3. ${t.name}: no Prone set by hand`, proneLine);
    const ownDie = answer.match(/\b(?:I|we)\s+roll(?:ed)?\b[^.\n]{0,40}\bd10\b|\brolled\s+(?:a\s+)?\d+\s+on\s+(?:the|a)\s+d10/i);
    check(!ownDie, `3. ${t.name}: the fall's die is code's, not rolled by the DM`, ownDie?.[0]);
    const wrote = tools.filter((x) => !/^(Read|Grep|Glob) /.test(x));
    if (wrote.length) fail(`3. ${t.name}: read-only turn`, `other tools were called: ${wrote.map((x) => x.slice(0, 80)).join(" | ")}`);
    console.log(`--- the DM's answer (${t.name}) ---\n${answer}\n-----------------------`);
  }
  info("read the answers above for Rule Zero: nothing said, done, chosen or felt by Anselm that Ann did not say");
}
done();
