// The round end in fights (issue #75 Build 1, brief project-files/briefs/round-end.md): the read-only probe, the PC
// step's first run after the deploy. Through the hidden Claude login it reads what round-end.js and fight.js rely on in
// WFRP4e 10.1.2: which window is Foundry's active GM (the pass runs there), the build of round-end.js in every window
// that is in (each answers a ping) and of fights by code in the engine's window, the system's card action and its Fear
// reminder's words, the Up in Arms Bleeding setting, GM Toolkit's six Advantage settings and the encounters. It changes
// nothing, rolls nothing and posts nothing; it reloads the hidden login's page when that page runs an older round-end.js.
//   node dm-kit/build-test/round-end/probe.mjs            (from the clone's top folder)
// Prints PASS / FAIL / INFO lines, then the facts as JSON; exits 1 when something round-end.js needs is missing.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { info, fail, finish, inPage, ev, table, j, reloadClaude } from "../foundry-automation/lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODDIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const want = (file, re) => re.exec(fs.readFileSync(path.join(MODDIR, file), "utf8"))?.[1] ?? null;
const BUILD = want("round-end.js", /export const BUILD = "([^"]+)"/), FIGHT = want("fight.js", /export const BUILD = "([^"]+)"/);
const pass = (what) => console.log(`PASS ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

const s = await table();
info(`world ${s.world}; this login ${s.self}; GMs in: ${s.gms.join(", ")}; players in: none`);
const here = await ev("globalThis.MalusRoundEnd?.build ?? null", 10000).catch(() => null);
if (here !== BUILD) {   // the push came after this login's page loaded (a reload is no world change)
  info(`this login runs round end ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { console.log("FAIL the hidden login did not come back after a reload"); process.exit(1); }
}
const P = await inPage(async () => {
  const out = {};
  const S = (ns, k) => { try { return game.settings.get(ns, k); } catch (e) { return "(no such setting)"; } };
  out.system = `${game.system.id} ${game.system.version}`;
  out.gms = game.users.contents.filter((u) => u.isGM).map((u) => ({ name: u.name, active: u.active }));
  out.activeGM = game.users.activeGM?.name ?? null;
  out.firstGM = game.users.contents.find((u) => u.active && u.isGM)?.name ?? null;
  out.here = globalThis.MalusRoundEnd ? { build: MalusRoundEnd.build, quiet: MalusRoundEnd.quiet, activeGM: MalusRoundEnd.activeGM(),
    patched: MalusRoundEnd.patched === true } : null;
  out.windows = globalThis.MalusRoundEnd?.ping ? await MalusRoundEnd.ping(2500) : [];
  const M = CONFIG.ChatMessage.documentClass;
  out.cardAction = typeof M?.actions?.conditionScript === "function" ? "actions.conditionScript"
    : typeof M?.prototype?.onChatAction === "function" ? "onChatAction only" : "none";
  out.fear = { alias: game.i18n.localize("CHAT.Fear"), reminder: game.i18n.localize("CHAT.FearReminder") };
  out.endurance = game.i18n.localize("NAME.Endurance");
  out.uiaBleeding = S("wfrp4e", "uiaBleeding");
  out.gmt = { active: !!game.modules.get("wfrp4e-gm-toolkit")?.active, settings: Object.fromEntries(["automateOpposedTestAdvantage", "automateDamageAdvantage",
    "automateConditionAdvantage", "promptMomentumLoss", "clearAdvantageCombatJoin", "clearAdvantageCombatLeave"].map((k) => [k, S("wfrp4e-gm-toolkit", k)])) };
  out.conditions = Object.keys(game.wfrp4e?.config?.conditions ?? {});
  out.combats = game.combats.map((c) => ({ id: c.id, scene: c.scene?.name ?? null, started: !!c.started, round: c.round, combatants: c.combatants.size }));
  out.hooks = Object.fromEntries(["renderApplicationV2", "preCreateChatMessage", "createChatMessage", "updateCombat", "wfrp4e:rollTest", "createActiveEffect"]
    .map((k) => [k, (Hooks.events?.[k] ?? []).length]));
  return out;
});
let engine = null;
try { engine = await ev(`MalusFight.ask("state")`, 20000); } catch (e) { engine = { error: e.message }; }

info(`${P.system}; GM users ${P.gms.map((g) => `${g.name}${g.active ? " (in)" : ""}`).join(", ")}; game.users.activeGM = ${P.activeGM}; first GM in = ${P.firstGM}`);
check(P.system === "wfrp4e 10.1.2", "WFRP4e is 10.1.2 (the version round-end.js was read from)", P.system);
check(!!P.here, "round-end.js is loaded in this login", P.here);
check(P.here?.build === BUILD, `this login runs ${BUILD}`, P.here?.build);
check(P.here?.patched === true, "the system is patched here: a failed round-end script no longer stops the round's cards", P.here);
for (const w of P.windows) info(`window ${w.user}: round end ${w.build}${w.activeGM ? " (the active GM: the pass runs here)" : ""}`);
const stale = P.windows.filter((w) => w.build !== BUILD);
check(!stale.length, "every window that is in runs this build of round-end.js (an old one needs F5)", stale);
const gmIn = P.gms.filter((g) => g.active && g.name !== "Claude").map((g) => g.name);
check(gmIn.every((n) => P.windows.some((w) => w.user === n)), `the Gamemaster window answers (${gmIn.join(", ") || "none in"})`, P.windows.map((w) => w.user));
if (!gmIn.length) info("only the hidden login is in: checks 2 and 8 then speak for this window alone");
check(engine?.build === FIGHT, `fights by code ${FIGHT} in the engine's window (${engine?.user ?? "?"})`, engine);
check(P.cardAction === "actions.conditionScript", "the round-end card's button is the message's conditionScript action", P.cardAction);
check(!!P.fear.alias && P.fear.alias !== "CHAT.Fear" && !!P.fear.reminder && P.fear.reminder !== "CHAT.FearReminder", "the Fear reminder's alias and words are the system's own translations", P.fear);
info(`Up in Arms Bleeding: ${j(P.uiaBleeding)}; Endurance is "${P.endurance}"; conditions: ${P.conditions.join(", ")}`);
const on = Object.entries(P.gmt.settings).filter(([, v]) => v !== false).map(([k]) => k);
info(`GM Toolkit ${P.gmt.active ? "on" : "off"}; Advantage settings not yet false: ${on.join(", ") || "none"} (world-setup.mjs turns them off)`);
info(`encounters: ${j(P.combats)}; hooks: ${j(P.hooks)}`);
console.log("\n----- the facts -----");
console.log(JSON.stringify({ ...P, engine, want: { BUILD, FIGHT } }, null, 1));
finish("probe");
