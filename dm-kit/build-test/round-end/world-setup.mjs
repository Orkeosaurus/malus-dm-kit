// The round end in fights (issue #75 Build 1, brief project-files/briefs/round-end.md, "Advantage" and "The stray
// encounter"): the one-off world change of this build, after a world backup, in the hidden Claude login.
//   1. GM Toolkit's six Advantage settings go off (automateOpposedTestAdvantage, automateDamageAdvantage,
//      automateConditionAdvantage, promptMomentumLoss, clearAdvantageCombatJoin, clearAdvantageCombatLeave): fight.js
//      owns Advantage, and the toolkit moved it a second time (+2 for a won test) and opened its "Lose Momentum"
//      window in the hidden login, where nobody can answer it.
//   2. The stray encounter CQNrPg92hiP4t6fl (no scene, no combatants, never started; nobody knows where it came from)
//      is deleted, on Dustin's word for that one document (thread "Build the fight round end", 2026-11-26), and only if
//      it is still scene-less, empty and not started. Anything else: it reports and stops.
// Why a script on the hidden login and not a World CLI change file (docs/agents/world-change.md): a module's world
// setting is set through that module's registered setting (game.settings.set), which runs its own onChange, and a combat
// encounter is not one of World CLI's documents (actors, items, journals, scenes, folders, ownership). World CLI cannot
// bin a combat either, hence the one delete, guarded as above.
//   node dm-kit/build-test/round-end/world-setup.mjs           (from the clone's top folder; no player in the game)
//   node dm-kit/build-test/round-end/world-setup.mjs --check   reads only: the settings and the encounter, no backup
// Prints PASS / FAIL / INFO lines; exits 1 when a step failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { info, fail, finish, inPage, table, j } from "../foundry-automation/lib.mjs";

const CHECK = process.argv.includes("--check");
const STRAY = "CQNrPg92hiP4t6fl";
const GMT = "wfrp4e-gm-toolkit";
const KEYS = ["automateOpposedTestAdvantage", "automateDamageAdvantage", "automateConditionAdvantage", "promptMomentumLoss",
  "clearAdvantageCombatJoin", "clearAdvantageCombatLeave"];
const pass = (what) => console.log(`PASS ${what}`);

const read = ({ GMT, KEYS, STRAY }) => {
  const S = (k) => { try { return game.settings.get(GMT, k); } catch (e) { return `(no such setting: ${e.message})`; } };
  const c = game.combats.get(STRAY);
  return { module: !!game.modules.get(GMT)?.active, version: game.modules.get(GMT)?.version ?? null,
    settings: Object.fromEntries(KEYS.map((k) => [k, S(k)])),
    stray: c ? { id: c.id, scene: c.scene?.id ?? null, combatants: c.combatants.size, started: !!c.started, round: c.round, active: !!c.active } : null,
    sceneless: game.combats.filter((x) => !x.scene).map((x) => ({ id: x.id, combatants: x.combatants.size, started: !!x.started })) };
};

const s = await table();
info(`world ${s.world}; this login ${s.self}; GMs in: ${s.gms.join(", ")}; players in: none`);
const before = await inPage(read, { GMT, KEYS, STRAY });
info(`GM Toolkit ${before.module ? `on, ${before.version}` : "not enabled"}; settings now ${j(before.settings)}`);
info(`the stray encounter: ${before.stray ? j(before.stray) : "not in the world"}; encounters on no scene: ${j(before.sceneless)}`);
if (CHECK) {
  const off = KEYS.filter((k) => before.settings[k] === false);
  (off.length === KEYS.length ? pass : fail)(`0. GM Toolkit's six Advantage settings read false (${off.length} of 6)`, before.settings);
  (!before.stray ? pass : fail)(`0. the stray encounter ${STRAY} is gone`, before.stray);
  finish("check");
}

// workflow rule 4: a world backup before the world is changed (World CLI's own live copy, the five newest kept)
try {
  const { backupWorld } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
  const b = backupWorld();
  info(`world backup ${b.path} (${b.files} files, a live copy), at ${new Date().toISOString()}`);
} catch (e) { console.log(`FAIL no world backup, so nothing is changed (${e.message})`); process.exit(1); }

// 1. the settings
if (!before.module) info("GM Toolkit is not enabled: its settings are set anyway, so they hold if it is switched on again");
const set = await inPage(async ({ GMT, KEYS }) => {
  const out = {};
  for (const k of KEYS) {
    try { await game.settings.set(GMT, k, false); out[k] = "set"; } catch (e) { out[k] = `failed: ${e.message}`; }
  }
  return out;
}, { GMT, KEYS });
const after = await inPage(read, { GMT, KEYS, STRAY });
const wrong = KEYS.filter((k) => after.settings[k] !== false);
(wrong.length ? fail : pass)(`1. GM Toolkit's six Advantage settings read false (${KEYS.length - wrong.length} of 6)`, { set, now: after.settings });

// 2. the stray encounter: only as it was found
const st = after.stray;
if (!st) info(`2. the stray encounter ${STRAY} is not in the world: nothing to delete`);
else if (st.scene || st.combatants || st.started) fail(`2. the stray encounter is no longer scene-less, empty and not started, so it is left alone: tell Claude`, st);
else {
  const gone = await inPage(async (id) => {
    const c = game.combats.get(id);
    if (!c || c.scene || c.combatants.size || c.started) return { left: true, why: "it changed just now" };
    await c.delete();
    return { left: !!game.combats.get(id) };
  }, STRAY);
  (!gone.left ? pass : fail)(`2. the stray encounter ${STRAY} is deleted`, gone);
}
const end = await inPage(read, { GMT, KEYS, STRAY });
info(`encounters on no scene now: ${j(end.sceneless)}`);
finish("world setup");
