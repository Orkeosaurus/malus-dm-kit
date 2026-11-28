// Criticals and Fumbles on every Test (Core p. 152, "Options: Criticals & Fumbles"): Dustin turned the book's optional
// rule ON on 2026-11-28 (decision card in thread "Check the DM picks test difficulty right": "Yes, the book's optional
// rule"). This switches the WFRP4e world setting `wfrp4e.criticalsFumblesOnAllTests` on in the Malus world, after a
// world backup, and checks it works.
// Why a script on the hidden Claude login and not a World CLI change file: a system setting is not a document, and
// World CLI changes documents only (repo CLAUDE.md, "Changing the world"). The route switch-off-aa.mjs takes.
// Run from the clone's top folder, with no player in the game:
//   node dm-kit/build-test/difficulty/crits-all-tests.mjs           back up the world, switch it on, check
//   node dm-kit/build-test/difficulty/crits-all-tests.mjs --check   check only, change nothing
//   node dm-kit/build-test/difficulty/crits-all-tests.mjs --undo    switch it back off (the book's default)
// The checks roll nothing: on a test set up for a PC (a Characteristic Test, no dialog, no chat card) the die is set
// (preData.roll) and the system's own result worked out, as test-magic.mjs does. With the rule on, a passed double
// reads "Astounding Success" and a failed one "Astounding Failure" whatever the SL, a roll that is no double keeps its
// own row; the panel's reading of those results (offers.js doubleOf) agrees, and where this window already runs the new
// module files the line the DM gets (panel.js describe, through MalusOffers.describe) adds "Critical!" / "Fumble!".
// A world setting reaches every open window at once: no reload is needed.
// Run 1 on the PC (154631c, 2026-11-28): all checks passed and the setting is ON; the live line was not checked (the hidden
// login ran older module files). After its next reload, --check covers it and changes nothing.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

// the clone's top folder is where this runs from: on the PC dm-kit/ is a junction to the live Malus DM folder
const REPO = path.resolve(".");
if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); }
const { findGamePage, evaluate } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
const UNDO = process.argv.includes("--undo");
const ONLY_CHECK = process.argv.includes("--check");
const KEY = "criticalsFumblesOnAllTests";
let fails = 0;
const pass = (what, more) => console.log(`PASS ${what}${more ? `: ${more}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const stop = (why) => { fail(why); console.log(`${fails} check(s) FAILED`); process.exit(1); };

const on = spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8" }).stdout.trim();
if (on !== "off") stop(`players out of the game (tools/game-on.mjs says "${on}")`);
const page = (await findGamePage()).page;
if (!page) stop("the hidden Claude login in the Malus world");

const STATE = `(() => ({ world: game.world?.id, ready: !!game.ready, value: game.settings.get("wfrp4e", ${JSON.stringify(KEY)}),
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name) }))()`;
let s = await evaluate(page, STATE, 15000);
if (s.world !== "malus") stop(`the Malus world is running (got ${s.world})`);
if (s.players.length) stop(`no player logged in (${s.players.join(", ")})`);
const want = !UNDO;
info(`wfrp4e.${KEY} is ${s.value ? "on" : "off"}`);

if (!ONLY_CHECK && s.value !== want) {
  try {
    const pc = await import(pathToFileURL(path.join(REPO, "tools", "world-cli", "pc.mjs")).href);
    const b = pc.backupWorld();
    pass("world backed up", `${b.path} (${b.files} files)`);
  } catch (e) { stop(`world backup: ${e.message}`); }
  const set = await evaluate(page, `(async () => { await game.settings.set("wfrp4e", ${JSON.stringify(KEY)}, ${JSON.stringify(want)});
    return game.settings.get("wfrp4e", ${JSON.stringify(KEY)}); })()`, 30000);
  check(set === want, `wfrp4e.${KEY} is now ${want ? "on" : "off"}`, set);
  s = await evaluate(page, STATE, 15000);
} else if (!ONLY_CHECK) pass(`wfrp4e.${KEY} is already ${want ? "on" : "off"}: nothing to change`);

// three set dice on one PC's Intelligence test: a passed double, a failed double, a passed roll that is no double
const PROBE = `(async () => {
  // a PC that is not in the bin (run 1 took "(bin) Gundrik (Tutorial)": harmless, set dice and no card, but not meant)
  const pcs = game.actors.filter((x) => x.type === "character" && !/^\(bin\)/i.test(x.name));
  const a = pcs.find((x) => x.hasPlayerOwner) ?? pcs[0];
  if (!a) return { error: "no character actor" };
  const run = async (roll) => {
    const t = await a.setupCharacteristic("int", { skipDialog: true, fields: { difficulty: "challenging", modifier: 0 } });
    t.reset(); t.preData.roll = roll; await t.rollDices(); await t.computeResult();
    let line = null;
    try { line = globalThis.MalusOffers?.describe?.(t) ?? null; } catch (e) { line = "describe failed: " + e.message; }
    return { roll, target: t.result.target, SL: t.result.SL, outcome: t.result.outcome, description: t.result.description,
      critical: t.result.critical ?? null, fumble: t.result.fumble ?? null, line };
  };
  const first = await run(50);
  const T = Number(first.target);
  const doubles = [11, 22, 33, 44, 55, 66, 77, 88];
  const crit = [...doubles].reverse().find((d) => d <= T && d > 5);
  const fum = doubles.find((d) => d > T && d < 96);
  const plain = crit ? (crit + 1 <= T ? crit + 1 : crit - 1) : null;
  return { actor: a.name, target: T, astoundingS: game.i18n.localize("ROLL.AstoundingSuccess"),
    astoundingF: game.i18n.localize("ROLL.AstoundingFailure"), on: game.settings.get("wfrp4e", ${JSON.stringify(KEY)}),
    crit: crit ? await run(crit) : null, fum: fum ? await run(fum) : null, plain: plain ? await run(plain) : null };
})()`;
let p;
try { p = await evaluate(page, PROBE, 60000); } catch (e) { stop(`the probe ran: ${e.message}`); }
if (p.error) stop(`the probe: ${p.error}`);
info(`probe on ${p.actor}'s Intelligence (target ${p.target}), rule ${p.on ? "on" : "off"}`);
for (const k of ["crit", "fum", "plain"]) if (p[k]) info(`${k}: ${JSON.stringify(p[k])}`);
if (!p.crit || !p.fum || !p.plain) fail("the probe found a passed double, a failed double and a plain roll for this target", p);
else if (want) {
  check(p.crit.outcome === "success" && p.crit.description === p.astoundingS, `a passed double (${p.crit.roll}, ${p.crit.SL} SL) reads "${p.astoundingS}"`, p.crit);
  check(p.fum.outcome === "failure" && p.fum.description === p.astoundingF, `a failed double (${p.fum.roll}, ${p.fum.SL} SL) reads "${p.astoundingF}"`, p.fum);
  check(p.plain.description !== p.astoundingS || Number(String(p.plain.SL).replace("+", "")) >= 6, `a roll that is no double (${p.plain.roll}) keeps its own row ("${p.plain.description}")`, p.plain);
  // the panel's own reading (offers.js doubleOf, the same file the module loads) agrees with what the system gave
  const { doubleOf } = await import(pathToFileURL(path.join(REPO, "dm-kit", "voice", "foundry-module", "malus-narrator", "offers.js")).href);
  check(doubleOf(p.crit) === "critical" && doubleOf(p.fum) === "fumble" && doubleOf(p.plain) === "",
    "the panel reads the same three results as Critical, Fumble and neither (offers.js doubleOf)", [doubleOf(p.crit), doubleOf(p.fum), doubleOf(p.plain)]);
  if (p.crit.line === null) info("MalusOffers.describe is not on this window yet (the hidden login runs older module files until its next reload): the live line was not checked");
  else {
    check(/ Critical!/.test(p.crit.line), "the DM's line for the passed double ends \"Critical!\"", p.crit.line);
    check(/ Fumble!/.test(p.fum.line), "the DM's line for the failed double ends \"Fumble!\"", p.fum.line);
    check(!/Critical!|Fumble!/.test(p.plain.line), "the DM's line for the plain roll has neither", p.plain.line);
  }
} else {
  check(p.crit.description !== p.astoundingS || Number(String(p.crit.SL).replace("+", "")) >= 6, "rule off: a passed double keeps its SL's row", p.crit);
}
info("Dustin's Gamemaster window has the setting at once (a world setting); its panel reads it on the next roll.");
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
